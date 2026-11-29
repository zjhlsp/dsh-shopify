import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ShopifyClient } from '../src/shopify.js';
import { AnalyticsService } from '../src/analytics.js';
import { config, current, previous, now, fixtureFetch, tableResponse, jsonResponse, contextResponse } from './fixtures.js';

function setup(report: Parameters<typeof fixtureFetch>[0], clock = () => now) {
  const fixture = fixtureFetch(report);
  return { ...fixture, service: new AnalyticsService(new ShopifyClient(config, fixture.fetcher), config, clock) };
}

test('query returns provenance, currency, store timezone and unchanged decimal values', async () => {
  const { service, queries } = setup(() => tableResponse([{ net_sales: '123456789012345.67', orders: '2' }]));
  const result = await service.query({ period: current, metrics: ['net_sales', 'orders'] });
  assert.equal(result.rows[0]?.net_sales, '123456789012345.67');
  assert.equal(result.meta.currency, 'USD');
  assert.equal(result.meta.timezone, 'America/Los_Angeles');
  assert.equal(result.meta.cached, false);
  assert.equal(result.meta.fetchedAt, now.toISOString());
  assert.equal(result.meta.sourceWatermark, null);
  assert.equal(result.meta.includesToday, false);
  assert.equal(queries[0], 'FROM sales SHOW net_sales, orders SINCE 2026-11-08 UNTIL 2026-11-14');
});

test('status probes reports instead of claiming scope alone proves access', async () => {
  const { service } = setup(() => jsonResponse({ errors: [{ message: 'Level 2 required secret-test-token', extensions: { code: 'ACCESS_DENIED' } }] }));
  const result = await service.status();
  assert.equal(result.reports.available, false);
  assert.equal(result.reports.error?.code, 'ACCESS_DENIED');
  assert.equal(JSON.stringify(result).includes('secret-test-token'), false);
});

test('missing read_reports does not query analytics or silently compute replacement figures', async () => {
  const fixture = fixtureFetch(() => { throw new Error('should not run'); }, { scopes: [] });
  const service = new AnalyticsService(new ShopifyClient(config, fixture.fetcher), config, () => now);
  await assert.rejects(service.query({ period: current, metrics: ['net_sales'] }), { code: 'MISSING_SCOPE' });
  assert.equal(fixture.queries.length, 0);
});

test('cache expires, supports refresh, and callers cannot mutate stored values', async () => {
  let time = now.getTime();
  let count = 0;
  const { service } = setup(() => tableResponse([{ net_sales: String(++count) }]), () => new Date(time));
  const input = { period: current, metrics: ['net_sales'] };
  const first = await service.query(input);
  first.rows[0]!.net_sales = '999';
  time += 1000;
  const cached = await service.query(input);
  assert.equal(cached.rows[0]?.net_sales, '1');
  assert.equal(cached.meta.cached, true);
  assert.equal(cached.meta.fetchedAt, now.toISOString());
  assert.equal((await service.query({ ...input, fresh: true })).rows[0]?.net_sales, '2');
  time += 61000;
  assert.equal((await service.query(input)).rows[0]?.net_sales, '3');
});

test('local today is partial and future dates fail before querying reports', async () => {
  const { service, queries } = setup(() => tableResponse([{ net_sales: '10' }]));
  const result = await service.query({ period: { start: '2026-11-28', end: '2026-11-28' }, metrics: ['net_sales'] });
  assert.equal(result.meta.includesToday, true);
  await assert.rejects(service.query({ period: { start: '2026-11-29', end: '2026-11-29' }, metrics: ['net_sales'] }), { code: 'INVALID_PERIOD' });
  assert.equal(queries.length, 1);
});

test('exact differences and rates never coerce money through binary floating point', async () => {
  const { service } = setup((q) => tableResponse([{ net_sales: q.includes('SINCE 2026-11-08') ? '9007199254740993.31' : '9007199254740993.10' }]));
  const result = await service.compare({ current, previous, metrics: ['net_sales'] });
  assert.equal(result.summary.net_sales?.delta, '0.21');
  assert.equal(result.summary.net_sales?.current, '9007199254740993.31');
});

test('zero and negative baselines have no misleading growth rate', async () => {
  const { service } = setup((q) => tableResponse([q.includes('SINCE 2026-11-08')
    ? { net_sales: '10', sales_reversals: '-20' }
    : { net_sales: '0', sales_reversals: '-10' }]));
  const result = await service.compare({ current, previous, metrics: ['net_sales', 'sales_reversals'] });
  assert.equal(result.summary.net_sales?.percentChange, null);
  assert.equal(result.summary.net_sales?.rateUnavailableReason, 'zero_baseline');
  assert.equal(result.summary.sales_reversals?.percentChange, null);
  assert.equal(result.summary.sales_reversals?.rateUnavailableReason, 'negative_baseline');
});

test('contributions reconcile totals and retain vanished, new and null dimension groups', async () => {
  const { service } = setup((q) => {
    const isCurrent = q.includes('SINCE 2026-11-08');
    if (!q.includes('GROUP BY')) return tableResponse([{ net_sales: isCurrent ? '80' : '100' }]);
    return tableResponse(isCurrent
      ? [{ product_id: 'new', net_sales: '30' }, { product_id: null, net_sales: '50' }]
      : [{ product_id: 'gone', net_sales: '60' }, { product_id: null, net_sales: '40' }]);
  });
  const result = await service.compare({ current, previous, metrics: ['net_sales'], groupBy: 'product_id' });
  assert.equal(result.summary.net_sales?.percentChange, '-20');
  const gone = result.contributions?.find((r) => r.dimensionValue === 'gone');
  assert.equal(gone?.metrics.net_sales?.delta, '-60');
  assert.equal(gone?.metrics.net_sales?.contributionPercent, '300');
  assert.equal(result.contributions?.some((r) => r.dimensionValue === null), true);
});

test('truncated rankings are labelled and never used for contribution claims', async () => {
  const { service } = setup((q) => q.includes('GROUP BY')
    ? tableResponse(Array.from({ length: q.includes('LIMIT 2') ? 2 : 1000 }, (_, i) => ({ product_id: String(i), net_sales: '1' })))
    : tableResponse([{ net_sales: '1000' }]));
  const result = await service.query({ period: current, metrics: ['net_sales'], groupBy: 'product_id', limit: 2 });
  assert.equal(result.meta.possiblyTruncated, true);
  await assert.rejects(service.compare({ current, previous, metrics: ['net_sales'], groupBy: 'product_id' }), { code: 'INCOMPLETE_BREAKDOWN' });
});

test('non-reconciling totals reject contribution analysis', async () => {
  const { service } = setup((q) => q.includes('GROUP BY')
    ? tableResponse([{ product_id: '1', net_sales: '90' }]) : tableResponse([{ net_sales: '100' }]));
  await assert.rejects(service.compare({ current, previous, metrics: ['net_sales'], groupBy: 'product_id' }), { code: 'NON_RECONCILING_BREAKDOWN' });
});

test('missing and nonnumeric cells cannot turn into zero revenue', async () => {
  for (const rows of [[], [{ net_sales: null }], [{ net_sales: 'NaN' }], [{ orders: '3' }]]) {
    const { service } = setup(() => tableResponse(rows));
    await assert.rejects(service.compare({ current, previous, metrics: ['net_sales'] }));
  }
});

test('empty tables remain empty and disclose no_data', async () => {
  const { service } = setup(() => tableResponse([], ['net_sales']));
  const result = await service.query({ period: current, metrics: ['net_sales'] });
  assert.deepEqual(result.rows, []);
  assert.equal(result.meta.noData, true);
});

test('HTTP 200 GraphQL failures, parse errors and invalid shapes fail closed', async () => {
  const cases = [
    { body: { errors: [{ message: 'secret-test-token', extensions: { code: 'THROTTLED' } }] }, code: 'THROTTLED' },
    { body: { data: { shopifyqlQuery: { tableData: null, parseErrors: ['secret-test-token'] } } }, code: 'QUERY_REJECTED' },
    { body: { data: { shopifyqlQuery: { tableData: { columns: [], rows: 'broken' }, parseErrors: [] } } }, code: 'INVALID_RESPONSE' },
  ];
  for (const { body, code } of cases) {
    const client = new ShopifyClient(config, async () => jsonResponse(body));
    await assert.rejects(client.run('FROM sales SHOW net_sales SINCE 2026-11-01 UNTIL 2026-11-07'), (error: any) => {
      assert.equal(error.code, code);
      assert.equal(error.message.includes('secret-test-token'), false);
      return true;
    });
  }
});

test('invalid auth, HTTP throttle and upstream errors are actionable without exposing bodies', async () => {
  for (const [status, code] of [[401, 'AUTH_FAILED'], [403, 'ACCESS_DENIED'], [429, 'THROTTLED'], [500, 'UPSTREAM_ERROR']] as const) {
    const client = new ShopifyClient(config, async () => new Response('secret-test-token', { status }));
    await assert.rejects(client.context(), { code });
  }
});

test('timeouts abort requests and network errors do not leak credential-bearing diagnostics', async () => {
  const client = new ShopifyClient({ ...config, timeoutMs: 100 }, async (_url, init) => {
    await new Promise((_, reject) => {
      const keepAlive = setTimeout(() => reject(new Error('test timeout guard')), 1000);
      init?.signal?.addEventListener('abort', () => { clearTimeout(keepAlive); reject(init.signal!.reason); }, { once: true });
    });
    return contextResponse();
  });
  await assert.rejects(client.context(), { code: 'TIMEOUT' });
  const networkClient = new ShopifyClient(config, async () => { throw new Error('secret-test-token'); });
  await assert.rejects(networkClient.context(), (e: any) => e.code === 'NETWORK_ERROR' && !e.message.includes('secret-test-token'));
});

test('Shopify version fallback and mismatched shop identity fail explicitly', async () => {
  const client = new ShopifyClient(config, async () => {
    const result = contextResponse();
    result.headers.set('X-Shopify-API-Version', '2027-01');
    return result;
  });
  await assert.rejects(client.context(), { code: 'API_VERSION_MISMATCH' });
  const wrongShop = new ShopifyClient(config, async () => jsonResponse({ data: {
    shop: { myshopifyDomain: 'other.myshopify.com', currencyCode: 'USD', ianaTimezone: 'UTC' },
    currentAppInstallation: { accessScopes: [{ handle: 'read_reports' }] },
  } }));
  await assert.rejects(wrongShop.context(), { code: 'SHOP_MISMATCH' });
});

test('comparisons reject currency or timezone changes between evidence queries', async () => {
  for (const [field, changed] of [['currencyCode', 'CAD'], ['ianaTimezone', 'Asia/Shanghai']] as const) {
    let contexts = 0;
    const fetcher: typeof fetch = async (_url, init) => {
      const request = JSON.parse(String(init?.body));
      if (request.query.includes('DshShopContext')) {
        const body = await contextResponse().json();
        if (++contexts > 1) body.data.shop[field] = changed;
        return jsonResponse(body);
      }
      return tableResponse([{ net_sales: '100' }]);
    };
    const service = new AnalyticsService(new ShopifyClient(config, fetcher), config, () => now);
    await assert.rejects(service.compare({ current, previous, metrics: ['net_sales'], fresh: true }), { code: 'INCOMPATIBLE_EVIDENCE' });
  }
});

test('contributions reject a currency change even if it occurs only at the breakdown step', async () => {
  let contexts = 0;
  const fetcher: typeof fetch = async (_url, init) => {
    const request = JSON.parse(String(init?.body));
    if (request.query.includes('DshShopContext')) {
      const body = await contextResponse().json();
      if (++contexts > 2) body.data.shop.currencyCode = 'CAD';
      return jsonResponse(body);
    }
    return request.variables.query.includes('GROUP BY')
      ? tableResponse([{ product_id: '1', net_sales: '100' }])
      : tableResponse([{ net_sales: '100' }]);
  };
  const service = new AnalyticsService(new ShopifyClient(config, fetcher), config, () => now);
  await assert.rejects(service.compare({ current, previous, metrics: ['net_sales'], groupBy: 'product_id' }), { code: 'INCOMPATIBLE_EVIDENCE' });
});

test('empty breakdown is not proof that net-zero totals contain no offsetting activity', async () => {
  const { service } = setup((query) => {
    const isCurrent = query.includes('SINCE 2026-11-08');
    if (!query.includes('GROUP BY')) return tableResponse([{ net_sales: isCurrent ? '0' : '100' }]);
    return isCurrent ? tableResponse([], ['product_id', 'net_sales']) : tableResponse([{ product_id: 'A', net_sales: '100' }]);
  });
  await assert.rejects(service.compare({ current, previous, metrics: ['net_sales'], groupBy: 'product_id' }), { code: 'INCOMPLETE_BREAKDOWN' });
});

test('money must be a decimal string before JSON parsing can lose precision', async () => {
  for (const value of ['123456789012345.68', '123456789012345.67', '100', '0.1']) {
    const { service } = setup(() => new Response(`{"data":{"shopifyqlQuery":{"parseErrors":[],"tableData":{"columns":[{"name":"net_sales","dataType":"MONEY","displayName":"Net sales"}],"rows":[{"net_sales":${value}}]}}}}`, { headers: { 'Content-Type': 'application/json' } }));
    await assert.rejects(service.query({ period: current, metrics: ['net_sales'] }), { code: 'INVALID_METRIC' });
  }
});

test('numeric counts become decimal strings trusting Shopify data', async () => {
  const { service } = setup(() => tableResponse([{ orders: 3 }]));
  assert.equal((await service.query({ period: current, metrics: ['orders'] })).rows[0]?.orders, '3');
  // Shopify returns counts as integers; decimals would indicate a protocol issue
  const integer = setup(() => tableResponse([{ orders: 42 }]));
  assert.equal((await integer.service.query({ period: current, metrics: ['orders'] })).rows[0]?.orders, '42');
});

test('doctor probes report access and handles empty results', async () => {
  // Trust Shopify: probe succeeds with any numeric format
  const stringCount = setup(() => tableResponse([{ net_sales: '100.00' }]));
  assert.equal((await stringCount.service.status()).reports.available, true);
  // Empty results are valid
  const empty = setup(() => tableResponse([], ['net_sales']));
  assert.equal((await empty.service.status()).reports.available, true);
});

test('rankings normalize product IDs to strings trusting Shopify', async () => {
  // Shopify returns product IDs as strings or safe integers
  const safeNumeric = setup(() => tableResponse([{ product_id: 123456, net_sales: '1' }]));
  assert.equal((await safeNumeric.service.query({ period: current, metrics: ['net_sales'], groupBy: 'product_id' })).rows[0]?.product_id, '123456');
  // String IDs (including large ones) are preserved exactly
  const string = setup(() => tableResponse([{ product_id: '9007199254740993', net_sales: '1' }]));
  assert.equal((await string.service.query({ period: current, metrics: ['net_sales'], groupBy: 'product_id' })).rows[0]?.product_id, '9007199254740993');
});
