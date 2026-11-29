import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Context, Service } from '@deepseek-ai/cordis';
import { ToolsService } from '@deepseek-ai/dsh-tools';
import SystemPrompt from '@deepseek-ai/dsh-system-prompt';
import * as plugin from '../src/plugin/index.js';

test('native tools project to DSH schemas and are withdrawn with the plugin', async () => {
  const ctx = new Context();
  const routes = new Set<string>();
  class ConnectionFixture extends Service {
    constructor(scope: Context) { super(scope, 'connection'); }
    get fetch() {
      const scope = this.ctx;
      return { register: (route: { path: string }) => scope.effect(() => {
        routes.add(route.path); return () => { routes.delete(route.path); };
      }) };
    }
  }
  const providers = ctx.plugin((scope: Context) => {
    scope.provide('credentials', { readRecord: async () => undefined });
    scope.plugin(SystemPrompt, {});
    scope.plugin(ToolsService, {});
    scope.plugin(ConnectionFixture);
  });
  await providers.await();
  const fiber = ctx.plugin(plugin);
  await fiber.await();
  try {
    const schemas = ctx.tools.schemas();
    assert.equal(schemas.length, 4);
    assert.equal(routes.size, 1);
    const status = ctx.tools.get('shopify_get_data_status')!;
    await assert.rejects(status.execute({}, { signal: new AbortController().signal } as Parameters<typeof status.execute>[1]), /NOT_CONFIGURED/);
  } finally {
    await fiber.dispose();
    assert.equal(ctx.tools.schemas().length, 0);
    assert.equal(routes.size, 0);
    await providers.dispose();
  }
});
