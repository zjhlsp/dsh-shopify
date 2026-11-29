import { z } from 'zod';
import { AnalyticsService } from '../analytics.js';
import { loadConfig } from '../config.js';
import { AppError } from '../errors.js';
import { ShopifyClient } from '../shopify.js';
const recordSchema = z.object({
    version: z.literal(1), shop: z.string(), accessToken: z.string(),
    currency: z.string(), timezone: z.string(), checkedAt: z.string(),
}).strict();
export function normalizeShop(raw) {
    let value = raw.trim().toLowerCase();
    value = value.replace(/^https:\/\//, '').replace(/\/$/, '');
    if (/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value))
        value += '.myshopify.com';
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/.test(value)) {
        throw new AppError('INVALID_SHOP', '请输入店铺的 myshopify.com 域名或短店名，不要填写后台地址、自定义域名或路径。');
    }
    return value;
}
export function parseRecord(value) {
    const parsed = recordSchema.safeParse(value);
    if (!parsed.success)
        throw new AppError('INVALID_STORED_CONNECTION', '已保存的 Shopify 连接无法读取，请在插件页面重新配置。');
    loadConfig({ SHOPIFY_SHOP: parsed.data.shop, SHOPIFY_ACCESS_TOKEN: parsed.data.accessToken });
    return parsed.data;
}
function view(record) {
    if (!record)
        return { configured: false };
    return { configured: true, shop: record.shop, currency: record.currency, timezone: record.timezone, checkedAt: record.checkedAt };
}
export class PluginController {
    store;
    factory;
    lifetime = new AbortController();
    epoch = new AbortController();
    cached;
    tail = Promise.resolve();
    constructor(store, factory = config => new AnalyticsService(new ShopifyClient(config), config)) {
        this.store = store;
        this.factory = factory;
    }
    signal(signal) {
        return AbortSignal.any([this.lifetime.signal, ...(signal ? [signal] : [])]);
    }
    async read() {
        this.lifetime.signal.throwIfAborted();
        const record = await this.store.read();
        this.lifetime.signal.throwIfAborted();
        return record ? parseRecord(record) : undefined;
    }
    serialize(run) {
        const result = this.tail.then(run);
        this.tail = result.catch(() => { });
        return result;
    }
    invalidate() {
        this.epoch.abort();
        this.epoch = new AbortController();
        this.cached = undefined;
    }
    async describe() { return view(await this.read()); }
    save(raw, callerSignal) {
        const parsed = z.object({ shop: z.string().min(1).max(255), accessToken: z.string().max(4096) }).strict().safeParse(raw);
        if (!parsed.success)
            return Promise.reject(new AppError('INVALID_INPUT', '请填写有效店铺和 Admin API Token。'));
        const input = parsed.data;
        const signal = this.signal(callerSignal);
        return this.serialize(async () => {
            signal.throwIfAborted();
            const shop = normalizeShop(input.shop);
            // A supplied replacement must also recover a malformed old credential record.
            const old = input.accessToken.trim() ? undefined : await this.read();
            const token = input.accessToken.trim() || (old?.shop === shop ? old.accessToken : '');
            if (!token)
                throw new AppError('TOKEN_REQUIRED', '首次连接或切换店铺时必须填写该店铺的 Admin API Token。');
            const config = loadConfig({ SHOPIFY_SHOP: shop, SHOPIFY_ACCESS_TOKEN: token });
            const status = await this.factory(config).status(signal);
            signal.throwIfAborted();
            if (!status.reports.available) {
                throw new AppError('REPORTS_UNAVAILABLE', status.reports.error?.message ?? '无法访问 Shopify 报表，请检查 read_reports 权限和店铺报表能力。');
            }
            // ShopifyClient verifies the returned canonical domain against the configured shop.
            if (status.shop !== shop)
                throw new AppError('SHOP_MISMATCH', '返回的店铺域名不一致，请使用店铺的正式 myshopify.com 域名重试。');
            const record = { version: 1, shop, accessToken: token, currency: status.currency, timezone: status.timezone, checkedAt: status.checkedAt };
            await this.store.write(record, signal);
            this.invalidate();
            return view(record);
        });
    }
    disconnect() {
        return this.serialize(async () => {
            this.lifetime.signal.throwIfAborted();
            await this.store.remove();
            this.invalidate();
            return { configured: false };
        });
    }
    async run(work, callerSignal) {
        // Capture epoch before reading: a concurrent save/disconnect makes this operation obsolete.
        const epoch = this.epoch;
        const signal = AbortSignal.any([this.signal(callerSignal), epoch.signal]);
        const record = await this.read();
        signal.throwIfAborted();
        if (!record)
            throw new AppError('NOT_CONFIGURED', '请在 DSH「插件 → Shopify 报表助手」中配置店铺和 Token。');
        const config = loadConfig({ SHOPIFY_SHOP: record.shop, SHOPIFY_ACCESS_TOKEN: record.accessToken });
        if (!this.cached || this.cached.shop !== record.shop || this.cached.token !== record.accessToken) {
            this.cached = { shop: record.shop, token: record.accessToken, service: this.factory(config) };
        }
        const value = await work(this.cached.service, signal);
        signal.throwIfAborted();
        return value;
    }
    async check(callerSignal) {
        const status = await this.run((service, signal) => service.status(signal), callerSignal);
        if (!status.reports.available)
            throw new AppError('REPORTS_UNAVAILABLE', status.reports.error?.message ?? '当前无法读取 Shopify 报表。');
        return { configured: true, shop: status.shop, currency: status.currency, timezone: status.timezone, checkedAt: status.checkedAt };
    }
    status(signal) { return this.run((service, current) => service.status(current), signal); }
    query(input, signal) { return this.run((service, current) => service.query(input, current), signal); }
    compare(input, signal) { return this.run((service, current) => service.compare(input, current), signal); }
    dispose() { this.lifetime.abort(); this.invalidate(); }
}
//# sourceMappingURL=controller.js.map