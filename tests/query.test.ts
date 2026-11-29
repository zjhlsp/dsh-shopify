import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig } from '../src/config.js';
import { buildQuery, compareSchema, localDate, querySchema, validatePeriod } from '../src/query.js';

const env = { SHOPIFY_SHOP: 'test-store.myshopify.com', SHOPIFY_ACCESS_TOKEN: 'test-token' };
const period = { start: '2026-11-01', end: '2026-11-07' };

test('configuration binds requests to a Shopify hostname and rejects credential-bearing URLs', () => {
  assert.equal(loadConfig(env).shop, 'test-store.myshopify.com');
  for (const shop of ['https://test-store.myshopify.com', 'shop.myshopify.com.evil.com', 'localhost', 'x@y.myshopify.com', '../shop.myshopify.com']) {
    assert.throws(() => loadConfig({ ...env, SHOPIFY_SHOP: shop }));
  }
  assert.throws(() => loadConfig({ ...env, SHOPIFY_ACCESS_TOKEN: '' }));
  assert.throws(() => loadConfig({ ...env, SHOPIFY_ACCESS_TOKEN: 'secret\nheader' }));
  assert.throws(() => loadConfig({ ...env, SHOPIFY_API_VERSION: 'unstable' }));
  assert.throws(() => loadConfig({ ...env, SHOPIFY_CACHE_TTL_SECONDS: '-1' }));
});

test('query uses inclusive explicit dates and a stable product key', () => {
  const input = querySchema.parse({ period, metrics: ['net_sales', 'orders'], groupBy: 'product_id', limit: 10 });
  assert.equal(buildQuery(input), 'FROM sales SHOW net_sales, orders GROUP BY product_id SINCE 2026-11-01 UNTIL 2026-11-07 ORDER BY net_sales DESC LIMIT 10');
});

test('daily trend is ordered chronologically rather than by amount', () => {
  assert.equal(buildQuery(querySchema.parse({ period, metrics: ['net_sales'], groupBy: 'day' })),
    'FROM sales SHOW net_sales TIMESERIES day SINCE 2026-11-01 UNTIL 2026-11-07 ORDER BY day ASC LIMIT 50');
});

test('rejects arbitrary metrics, injected dates, raw queries and store overrides', () => {
  for (const input of [
    { period, metrics: ['net_sales FROM customers'] },
    { period: { ...period, start: '2026-11-01 WITH TOTALS' }, metrics: ['net_sales'] },
    { period, metrics: ['net_sales'], query: 'FROM customers SHOW email' },
    { period, metrics: ['net_sales'], shop: 'other.myshopify.com' },
    { period, metrics: ['net_sales', 'net_sales'] },
    { period, metrics: ['net_sales'], limit: 1001 },
  ]) assert.equal(querySchema.safeParse(input).success, false);
});

test('rejects impossible dates and limits periods using calendar days across month boundaries', () => {
  assert.equal(querySchema.safeParse({ period: { start: '2026-02-30', end: '2026-03-01' }, metrics: ['orders'] }).success, false);
  assert.throws(() => validatePeriod({ start: '2026-10-30', end: '2026-11-29' }, '2026-11-29'));
  assert.doesNotThrow(() => validatePeriod({ start: '2026-10-31', end: '2026-11-29' }, '2026-11-29'));
  assert.throws(() => validatePeriod({ start: '2026-11-29', end: '2026-11-28' }, '2026-11-29'));
  assert.throws(() => validatePeriod({ start: '2026-11-29', end: '2026-11-30' }, '2026-11-29'));
});

test('today follows the store timezone, including DST transition dates', () => {
  const now = new Date('2026-11-29T01:00:00Z');
  assert.equal(localDate(now, 'America/Los_Angeles'), '2026-11-28');
  assert.equal(localDate(now, 'Asia/Shanghai'), '2026-11-29');
  assert.equal(localDate(new Date('2026-11-01T08:30:00Z'), 'America/Los_Angeles'), '2026-11-01');
});

test('comparison requires nonoverlapping equal-length periods and additive metrics for contributions', () => {
  const base = { current: { start: '2026-11-08', end: '2026-11-14' }, previous: period, metrics: ['net_sales'] };
  assert.equal(compareSchema.safeParse(base).success, true);
  assert.equal(compareSchema.safeParse({ ...base, previous: { ...period, end: '2026-11-08' } }).success, false);
  assert.equal(compareSchema.safeParse({ ...base, previous: base.current }).success, false);
  assert.equal(compareSchema.safeParse({ ...base, groupBy: 'product_id', metrics: ['average_order_value'] }).success, false);
  assert.equal(compareSchema.safeParse({ ...base, groupBy: 'product_id', metrics: ['orders'] }).success, false);
});
