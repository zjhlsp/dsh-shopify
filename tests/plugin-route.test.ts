import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PluginController } from '../src/plugin/controller.js';
import { configurationRoute } from '../src/plugin/route.js';

test('configuration route rejects unexpected input without echoing secrets', async () => {
  const route = configurationRoute(new PluginController({ read: async () => undefined, write: async () => {}, remove: async () => {} }));
  for (const payload of [{ action: 'save', shop: 'demo', accessToken: 'TOP_SECRET', url: 'https://evil.test' }, { action: 'execute', accessToken: 'TOP_SECRET' }]) {
    const response = await route(new Request('http://localhost/api/dsh-shopify', { method: 'POST', body: JSON.stringify({ type: 'client-request', rpcId: '1', method: 'dsh-shopify', payload }) }));
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const text = await response.text();
    assert.equal(JSON.parse(text).result.ok, false);
    assert.ok(!text.includes('TOP_SECRET'));
  }
  const tooLarge = await route(new Request('http://localhost/api/dsh-shopify', { method: 'POST', body: 'TOP_SECRET'.repeat(1000) }));
  assert.ok(!(await tooLarge.text()).includes('TOP_SECRET'));
});
