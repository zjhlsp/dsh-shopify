import { z } from 'zod';
import { AnalyticsService } from '../analytics.js';
import { loadConfig, type Config } from '../config.js';
import { AppError } from '../errors.js';
import { ShopifyClient } from '../shopify.js';

const recordSchema = z.object({
  version: z.literal(1), shop: z.string(), accessToken: z.string(),
  currency: z.string(), timezone: z.string(), checkedAt: z.string(),
}).strict();
export type ConnectionRecord = z.infer<typeof recordSchema>;
export interface ConnectionStore {
  read(): Promise<ConnectionRecord | undefined>;
  write(record: ConnectionRecord, signal?: AbortSignal): Promise<void>;
  remove(): Promise<void>;
}
export interface AnalyticsPort {
  status(signal?: AbortSignal): Promise<{ shop: string; currency: string; timezone: string; checkedAt: string; reports: { available: boolean; error?: { code: string; message: string } } }>;
  query(input: unknown, signal?: AbortSignal): Promise<unknown>;
  compare(input: unknown, signal?: AbortSignal): Promise<unknown>;
}
export type ConnectionView = { configured: false } | {
  configured: true; shop: string; currency: string; timezone: string; checkedAt: string;
};

export function normalizeShop(raw: string): string {
  let value = raw.trim().toLowerCase();
  value = value.replace(/^https:\/\//, '').replace(/\/$/, '');
  if (/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value)) value += '.myshopify.com';
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/.test(value)) {
    throw new AppError('INVALID_SHOP', '请输入店铺的 myshopify.com 域名或短店名，不要填写后台地址、自定义域名或路径。');
  }
  return value;
}

export function parseRecord(value: unknown): ConnectionRecord {
  const parsed = recordSchema.safeParse(value);
  if (!parsed.success) throw new AppError('INVALID_STORED_CONNECTION', '已保存的 Shopify 连接无法读取，请在插件页面重新配置。');
  loadConfig({ SHOPIFY_SHOP: parsed.data.shop, SHOPIFY_ACCESS_TOKEN: parsed.data.accessToken });
  return parsed.data;
}

function view(record?: ConnectionRecord): ConnectionView {
  if (!record) return { configured: false };
  return { configured: true, shop: record.shop, currency: record.currency, timezone: record.timezone, checkedAt: record.checkedAt };
}

export class PluginController {
  private readonly lifetime = new AbortController();
  private epoch = new AbortController();
  private cached?: { shop: string; token: string; service: AnalyticsPort };
  private tail: Promise<unknown> = Promise.resolve();
  constructor(
    private readonly store: ConnectionStore,
    private readonly factory: (config: Config) => AnalyticsPort = config => new AnalyticsService(new ShopifyClient(config), config),
  ) {}

  private signal(signal?: AbortSignal): AbortSignal {
    return AbortSignal.any([this.lifetime.signal, ...(signal ? [signal] : [])]);
  }
  private async read(): Promise<ConnectionRecord | undefined> {
    this.lifetime.signal.throwIfAborted();
    const record = await this.store.read();
    this.lifetime.signal.throwIfAborted();
    return record ? parseRecord(record) : undefined;
  }
  private serialize<T>(run: () => Promise<T>): Promise<T> {
    const result = this.tail.then(run);
    this.tail = result.catch(() => {});
    return result;
  }
  private invalidate() {
    this.epoch.abort();
    this.epoch = new AbortController();
    this.cached = undefined;
  }
  async describe(): Promise<ConnectionView> { return view(await this.read()); }

  save(raw: unknown, callerSignal?: AbortSignal): Promise<ConnectionView> {
    const parsed = z.object({ shop: z.string().min(1).max(255), accessToken: z.string().max(4096) }).strict().safeParse(raw);
    if (!parsed.success) return Promise.reject(new AppError('INVALID_INPUT', '请填写有效店铺和 Admin API Token。'));
    const input = parsed.data;
    const signal = this.signal(callerSignal);
    return this.serialize(async () => {
      signal.throwIfAborted();
      const shop = normalizeShop(input.shop);
      // A supplied replacement must also recover a malformed old credential record.
      const old = input.accessToken.trim() ? undefined : await this.read();
      const token = input.accessToken.trim() || (old?.shop === shop ? old.accessToken : '');
      if (!token) throw new AppError('TOKEN_REQUIRED', '首次连接或切换店铺时必须填写该店铺的 Admin API Token。');
      const config = loadConfig({ SHOPIFY_SHOP: shop, SHOPIFY_ACCESS_TOKEN: token });
      const status = await this.factory(config).status(signal);
      signal.throwIfAborted();
      if (!status.reports.available) {
        throw new AppError('REPORTS_UNAVAILABLE', status.reports.error?.message ?? '无法访问 Shopify 报表，请检查 read_reports 权限和店铺报表能力。');
      }
      // ShopifyClient verifies the returned canonical domain against the configured shop.
      if (status.shop !== shop) throw new AppError('SHOP_MISMATCH', '返回的店铺域名不一致，请使用店铺的正式 myshopify.com 域名重试。');
      const record: ConnectionRecord = { version: 1, shop, accessToken: token, currency: status.currency, timezone: status.timezone, checkedAt: status.checkedAt };
      await this.store.write(record, signal);
      this.invalidate();
      return view(record);
    });
  }

  disconnect(): Promise<ConnectionView> {
    return this.serialize(async () => {
      this.lifetime.signal.throwIfAborted();
      await this.store.remove();
      this.invalidate();
      return { configured: false };
    });
  }

  private async run<T>(work: (service: AnalyticsPort, signal: AbortSignal) => Promise<T>, callerSignal?: AbortSignal): Promise<T> {
    // Capture epoch before reading: a concurrent save/disconnect makes this operation obsolete.
    const epoch = this.epoch;
    const signal = AbortSignal.any([this.signal(callerSignal), epoch.signal]);
    const record = await this.read();
    signal.throwIfAborted();
    if (!record) throw new AppError('NOT_CONFIGURED', '请在 DSH「插件 → Shopify 报表助手」中配置店铺和 Token。');
    const config = loadConfig({ SHOPIFY_SHOP: record.shop, SHOPIFY_ACCESS_TOKEN: record.accessToken });
    if (!this.cached || this.cached.shop !== record.shop || this.cached.token !== record.accessToken) {
      this.cached = { shop: record.shop, token: record.accessToken, service: this.factory(config) };
    }
    const value = await work(this.cached.service, signal);
    signal.throwIfAborted();
    return value;
  }
  async check(callerSignal?: AbortSignal): Promise<ConnectionView> {
    const status = await this.run((service, signal) => service.status(signal), callerSignal);
    if (!status.reports.available) throw new AppError('REPORTS_UNAVAILABLE', status.reports.error?.message ?? '当前无法读取 Shopify 报表。');
    return { configured: true, shop: status.shop, currency: status.currency, timezone: status.timezone, checkedAt: status.checkedAt };
  }
  status(signal?: AbortSignal) { return this.run((service, current) => service.status(current), signal); }
  query(input: unknown, signal?: AbortSignal) { return this.run((service, current) => service.query(input, current), signal); }
  compare(input: unknown, signal?: AbortSignal) { return this.run((service, current) => service.compare(input, current), signal); }
  dispose() { this.lifetime.abort(); this.invalidate(); }
}
