import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PluginController, normalizeShop, type ConnectionRecord, type ConnectionStore } from '../src/plugin/controller.js';

function fixture() {
  let record: ConnectionRecord | undefined;
  let fail = false;
  const store: ConnectionStore = {
    read: async () => record && structuredClone(record),
    write: async (value) => { record = structuredClone(value); },
    remove: async () => { record = undefined; },
  };
  let created = 0;
  const controller = new PluginController(store, () => {
    created++;
    return {
      status: async () => ({ shop: 'demo.myshopify.com', currency: 'USD', timezone: 'America/Los_Angeles', checkedAt: '2026-11-29T01:00:00Z', reports: { available: !fail } }),
      query: async () => ({ call: created }), compare: async () => ({}),
    };
  });
  return { controller, store, fail: () => { fail = true; }, created: () => created };
}

test('plugin normalizes shop names without accepting arbitrary URLs', () => {
  assert.equal(normalizeShop(' DEMO '), 'demo.myshopify.com');
  assert.equal(normalizeShop('https://Demo.myshopify.com/'), 'demo.myshopify.com');
  for (const value of ['demo.com', 'https://evil.test', 'demo.myshopify.com/path', 'user@demo.myshopify.com', 'demo.myshopify.com?x=1']) {
    assert.throws(() => normalizeShop(value));
  }
});

test('plugin validates before atomically saving and never returns the token', async () => {
  const { controller, store, fail } = fixture();
  assert.deepEqual(await controller.describe(), { configured: false });
  await assert.rejects(controller.query({}), /插件/);
  const result = await controller.save({ shop: 'demo', accessToken: 'private-token' });
  assert.equal(result.configured, true);
  assert.ok(!JSON.stringify(result).includes('private-token'));
  fail();
  await assert.rejects(controller.save({ shop: 'other', accessToken: 'new-token' }));
  assert.equal((await store.read())?.shop, 'demo.myshopify.com');
  assert.equal((await store.read())?.accessToken, 'private-token');
});

test('blank token can only reuse the same shop and a cancelled save writes nothing', async () => {
  const { controller, store } = fixture();
  await controller.save({ shop: 'demo', accessToken: 'private-token' });
  await controller.save({ shop: 'demo', accessToken: '' });
  await assert.rejects(controller.save({ shop: 'other', accessToken: '' }));
  const abort = new AbortController(); abort.abort();
  await assert.rejects(controller.save({ shop: 'other', accessToken: 'new-token' }, abort.signal));
  assert.equal((await store.read())?.shop, 'demo.myshopify.com');
});

test('disconnect and token rotation invalidate cached services', async () => {
  const { controller, created } = fixture();
  await controller.save({ shop: 'demo', accessToken: 'old-token' });
  await controller.query({}); const count = created();
  await controller.query({}); assert.equal(created(), count);
  await controller.save({ shop: 'demo', accessToken: 'new-token' });
  await controller.query({}); assert.ok(created() > count);
  await controller.disconnect();
  assert.deepEqual(await controller.describe(), { configured: false });
  await assert.rejects(controller.query({}));
});

test('explicit replacement credentials recover an invalid stored record', async () => {
  let record: ConnectionRecord | undefined;
  const controller = new PluginController({
    read: async () => record ?? ({ version: 1, shop: 'demo.myshopify.com', accessToken: 'old-token' } as ConnectionRecord),
    write: async value => { record = value; }, remove: async () => {},
  }, () => ({
    status: async () => ({ shop: 'demo.myshopify.com', currency: 'USD', timezone: 'UTC', checkedAt: '2026-11-29T01:00:00Z', reports: { available: true } }),
    query: async () => ({}), compare: async () => ({}),
  }));
  await assert.rejects(controller.describe());
  await controller.save({ shop: 'demo', accessToken: 'replacement-token' });
  assert.equal(record?.accessToken, 'replacement-token');
  assert.equal((await controller.describe()).configured, true);
});

test('unloading aborts an in-flight verification and prevents its commit', async () => {
  let saved = false;
  let release!: () => void;
  const entered = new Promise<void>(resolve => { release = resolve; });
  const controller = new PluginController({ read: async () => undefined, write: async () => { saved = true; }, remove: async () => {} }, () => ({
    status: async (signal) => {
      release();
      await new Promise<void>((resolve) => signal!.addEventListener('abort', () => resolve(), { once: true }));
      return { shop: 'demo.myshopify.com', currency: 'USD', timezone: 'UTC', checkedAt: '', reports: { available: true } };
    }, query: async () => ({}), compare: async () => ({}),
  }));
  const save = controller.save({ shop: 'demo', accessToken: 'token' });
  await entered; controller.dispose();
  await assert.rejects(save);
  assert.equal(saved, false);
});
