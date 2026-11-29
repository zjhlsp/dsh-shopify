import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../src/server.js';
import { ShopifyClient } from '../src/shopify.js';
import { AnalyticsService } from '../src/analytics.js';
import { config, current, previous, now, fixtureFetch, tableResponse } from './fixtures.js';

async function connect(report: Parameters<typeof fixtureFetch>[0]) {
  const fixture = fixtureFetch(report);
  const server = createServer(new AnalyticsService(new ShopifyClient(config, fixture.fetcher), config, () => now));
  const client = new Client({ name: 'test-operator', version: '1.0.0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(b);
  await client.connect(a);
  return { client, server };
}

test('MCP exposes only four read-only tools and returns a usable comparison through the protocol', async () => {
  const { client, server } = await connect((query) => tableResponse([{ net_sales: query.includes('SINCE 2026-11-08') ? '80' : '100' }]));
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ['compare_periods', 'get_data_status', 'get_metric_catalog', 'query_metrics']);
    assert.ok(tools.every((tool) => tool.annotations?.readOnlyHint === true));
    const result = await client.callTool({ name: 'compare_periods', arguments: { current, previous, metrics: ['net_sales'] } });
    assert.equal(result.isError, undefined);
    assert.equal((result.structuredContent as any).summary.net_sales.delta, '-20');
    assert.equal((result.structuredContent as any).evidence[0].currency, 'USD');
  } finally { await client.close(); await server.close(); }
});

test('invalid tool arguments and backend errors are tool failures, not fabricated answers', async () => {
  const { client, server } = await connect(() => { throw new Error('secret-test-token'); });
  try {
    const badInput = await client.callTool({ name: 'query_metrics', arguments: { period: current, metrics: ['net_sales'], shop: 'other.myshopify.com' } });
    assert.equal(badInput.isError, true);
    const failure = await client.callTool({ name: 'query_metrics', arguments: { period: current, metrics: ['net_sales'] } });
    assert.equal(failure.isError, true);
    assert.equal(JSON.stringify(failure).includes('secret-test-token'), false);
    assert.equal((failure.structuredContent as any).error.code, 'NETWORK_ERROR');
  } finally { await client.close(); await server.close(); }
});

test('real stdio process initializes and lists tools without contacting Shopify', async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['--import', 'tsx', 'src/cli.ts', 'serve'],
    cwd: process.cwd(),
    env: { SHOPIFY_SHOP: config.shop, SHOPIFY_ACCESS_TOKEN: config.accessToken },
    stderr: 'pipe',
  });
  let stderr = '';
  transport.stderr?.on('data', (data) => { stderr += data; });
  const client = new Client({ name: 'stdio-check', version: '1.0.0' });
  try {
    await client.connect(transport);
    assert.equal((await client.listTools()).tools.length, 4);
    const result = await client.callTool({ name: 'get_metric_catalog', arguments: {} });
    assert.equal((result.structuredContent as any).dataset, 'sales');
    assert.equal(stderr.includes(config.accessToken), false);
  } finally { await client.close(); }
});

test('CLI configuration errors go to stderr with a failing exit code and no token', async () => {
  const result = await new Promise<{ code: number | null; out: string; err: string }>((resolve) => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'src/cli.ts', 'serve'], {
      env: { ...process.env, SHOPIFY_SHOP: 'evil.com', SHOPIFY_ACCESS_TOKEN: 'secret-test-token' },
    });
    let out = ''; let err = '';
    child.stdout.on('data', (data) => { out += data; });
    child.stderr.on('data', (data) => { err += data; });
    child.on('close', (code) => resolve({ code, out, err }));
  });
  assert.equal(result.code, 1);
  assert.equal(result.out, '');
  assert.match(result.err, /CONFIG_ERROR/);
  assert.equal(result.err.includes('secret-test-token'), false);
});
