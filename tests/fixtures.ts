import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';

export const config = loadConfig({ SHOPIFY_SHOP: 'test-store.myshopify.com', SHOPIFY_ACCESS_TOKEN: 'secret-test-token' });
export const now = new Date('2026-11-29T01:00:00Z');
export const current = { start: '2026-11-08', end: '2026-11-14' };
export const previous = { start: '2026-11-01', end: '2026-11-07' };

export function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'X-Shopify-API-Version': '2026-10' } });
}

export function contextResponse(scopes = ['read_reports']) {
  return jsonResponse({ data: {
    shop: { myshopifyDomain: 'test-store.myshopify.com', currencyCode: 'USD', ianaTimezone: 'America/Los_Angeles' },
    currentAppInstallation: { accessScopes: scopes.map((handle) => ({ handle })) },
  } });
}

export function tableResponse(rows: Record<string, string | number | null>[], names = Object.keys(rows[0] ?? {})) {
  return jsonResponse({ data: { shopifyqlQuery: {
    tableData: { columns: names.map((name) => ({ name, dataType: 'STRING', displayName: name })), rows },
    parseErrors: [], parseWarnings: [],
  } } });
}

export function fixtureFetch(report: (query: string) => Response | Promise<Response>, options: { scopes?: string[] } = {}) {
  const queries: string[] = [];
  const fetcher: typeof fetch = async (url, init) => {
    assert.equal(String(url), 'https://test-store.myshopify.com/admin/api/2026-10/graphql.json');
    assert.equal(init?.method, 'POST');
    assert.equal(init?.redirect, 'error');
    assert.equal(new Headers(init?.headers).get('X-Shopify-Access-Token'), 'secret-test-token');
    const body = JSON.parse(String(init?.body));
    assert.match(body.query, /^query /);
    if (body.query.includes('DshShopContext')) return contextResponse(options.scopes);
    assert.equal(typeof body.variables?.query, 'string');
    queries.push(body.variables.query);
    return report(body.variables.query);
  };
  return { fetcher, queries };
}
