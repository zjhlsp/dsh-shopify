import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../src/server.js';
import { AnalyticsService } from '../src/analytics.js';
import { ShopifyClient } from '../src/shopify.js';
import { config, current, previous, now, fixtureFetch, tableResponse } from '../tests/fixtures.js';

// Explicit offline demonstration; these fixtures never substitute for live data in the server.
const fixture = fixtureFetch((query) => {
  const currentPeriod = query.includes('SINCE 2026-11-08');
  if (!query.includes('GROUP BY')) return tableResponse([{ net_sales: currentPeriod ? '8000.10' : '10000.30' }]);
  return tableResponse(currentPeriod
    ? [{ product_id: '1001', net_sales: '3000.10' }, { product_id: '1002', net_sales: '5000.00' }]
    : [{ product_id: '1001', net_sales: '6000.30' }, { product_id: '1002', net_sales: '4000.00' }]);
});
const server = createServer(new AnalyticsService(new ShopifyClient(config, fixture.fetcher), config, () => now));
const client = new Client({ name: 'offline-demo', version: '1.0.0' });
const [a, b] = InMemoryTransport.createLinkedPair();
try {
  await server.connect(b);
  await client.connect(a);
  const result = await client.callTool({ name: 'compare_periods', arguments: { current, previous, metrics: ['net_sales'], groupBy: 'product_id' } });
  if (result.isError) throw new Error('Offline demonstration failed');
  console.log(JSON.stringify({
    mode: 'OFFLINE DEMO — 模拟数据，不连接真实店铺，不调用大模型',
    question: '11 月 8–14 日相比前 7 天，净销售额变化主要来自哪些商品？',
    result: result.structuredContent,
  }, null, 2));
} finally { await client.close(); await server.close(); }
