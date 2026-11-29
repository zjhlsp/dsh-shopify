import { z } from 'zod';
import { AppError } from './errors.js';
const contextSchema = z.object({
    shop: z.object({ myshopifyDomain: z.string(), currencyCode: z.string().regex(/^[A-Z]{3}$/), ianaTimezone: z.string() }),
    currentAppInstallation: z.object({ accessScopes: z.array(z.object({ handle: z.string() })) }),
});
const tableSchema = z.object({
    columns: z.array(z.object({ name: z.string(), dataType: z.string(), displayName: z.string() })),
    rows: z.array(z.record(z.string(), z.union([z.string(), z.number().finite(), z.null()]))).max(1000),
});
const CONTEXT_QUERY = 'query DshShopContext { shop { myshopifyDomain currencyCode ianaTimezone } currentAppInstallation { accessScopes { handle } } }';
const REPORT_QUERY = 'query DshSalesReport($query: String!) { shopifyqlQuery(query: $query) { tableData { columns { name dataType displayName } rows } parseErrors parseWarnings } }';
const envelopeSchema = z.object({
    data: z.unknown().optional(),
    errors: z.array(z.object({ extensions: z.object({ code: z.string().optional() }).passthrough().optional() }).passthrough()).optional(),
});
export class ShopifyClient {
    config;
    fetcher;
    constructor(config, fetcher = fetch) {
        this.config = config;
        this.fetcher = fetcher;
    }
    async request(query, variables, signal) {
        const timeout = AbortSignal.timeout(this.config.timeoutMs);
        const combined = signal ? AbortSignal.any([timeout, signal]) : timeout;
        try {
            const response = await this.fetcher(`https://${this.config.shop}/admin/api/${this.config.apiVersion}/graphql.json`, {
                method: 'POST', redirect: 'error', signal: combined,
                headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': this.config.accessToken },
                body: JSON.stringify({ query, variables }),
            });
            if (!response.ok) {
                await response.body?.cancel();
                if (response.status === 401)
                    throw new AppError('AUTH_FAILED', 'Shopify 授权无效或已过期，请更新本地 Access Token。');
                if (response.status === 403)
                    throw new AppError('ACCESS_DENIED', 'Shopify 拒绝访问，请核对应用权限和受保护客户数据访问资格。');
                if (response.status === 429)
                    throw new AppError('THROTTLED', 'Shopify 请求额度不足，请稍后重试。', true);
                throw new AppError('UPSTREAM_ERROR', `Shopify 请求失败（HTTP ${response.status}）。`, response.status >= 500);
            }
            const version = response.headers.get('X-Shopify-API-Version');
            if (version && version !== this.config.apiVersion) {
                await response.body?.cancel();
                throw new AppError('API_VERSION_MISMATCH', 'Shopify 实际 API 版本与固定版本不同，请升级并重新验证连接器。');
            }
            const raw = await response.json().catch(() => { throw new AppError('INVALID_RESPONSE', 'Shopify 返回的内容不是有效 JSON。'); });
            const envelope = envelopeSchema.safeParse(raw);
            if (!envelope.success)
                throw new AppError('INVALID_RESPONSE', 'Shopify 返回了无法识别的响应。');
            if (envelope.data.errors?.length) {
                const codes = envelope.data.errors.map((e) => e.extensions?.code);
                if (codes.includes('THROTTLED'))
                    throw new AppError('THROTTLED', 'Shopify 查询额度不足，请稍后重试或缩小查询范围。', true);
                if (codes.includes('ACCESS_DENIED'))
                    throw new AppError('ACCESS_DENIED', 'Shopify 拒绝报表访问；请确认 read_reports 和 Level 2 受保护客户数据权限。');
                throw new AppError('GRAPHQL_ERROR', 'Shopify 拒绝了 GraphQL 请求；请核对 API 版本和应用权限。');
            }
            if (!envelope.data.data)
                throw new AppError('INVALID_RESPONSE', 'Shopify 没有返回有效数据。');
            return envelope.data.data;
        }
        catch (error) {
            if (signal?.aborted)
                throw new AppError('CANCELLED', '查询已取消。');
            if (timeout.aborted)
                throw new AppError('TIMEOUT', 'Shopify 查询超时，请缩小范围或稍后重试。', true);
            if (error instanceof AppError)
                throw error;
            throw new AppError('NETWORK_ERROR', '无法连接 Shopify；请检查网络与店铺域名。', true);
        }
    }
    async context(signal) {
        const parsed = contextSchema.safeParse(await this.request(CONTEXT_QUERY, undefined, signal));
        if (!parsed.success)
            throw new AppError('INVALID_RESPONSE', 'Shopify 店铺信息不完整。');
        const { shop, currentAppInstallation } = parsed.data;
        if (shop.myshopifyDomain !== this.config.shop)
            throw new AppError('SHOP_MISMATCH', '授权返回的店铺与配置店铺不一致。');
        try {
            new Intl.DateTimeFormat('en-US', { timeZone: shop.ianaTimezone });
        }
        catch {
            throw new AppError('INVALID_RESPONSE', 'Shopify 店铺时区无法识别。');
        }
        return { shop: shop.myshopifyDomain, currency: shop.currencyCode, timezone: shop.ianaTimezone, scopes: currentAppInstallation.accessScopes.map((scope) => scope.handle) };
    }
    async run(query, signal) {
        const raw = await this.request(REPORT_QUERY, { query }, signal);
        const parsed = z.object({ shopifyqlQuery: z.object({
                parseErrors: z.array(z.string()), parseWarnings: z.array(z.string()).optional(), tableData: z.unknown(),
            }) }).safeParse(raw);
        if (!parsed.success)
            throw new AppError('INVALID_RESPONSE', 'Shopify 报表响应结构无效。');
        if (parsed.data.shopifyqlQuery.parseErrors.length) {
            throw new AppError('QUERY_REJECTED', 'ShopifyQL 查询未被接受；该店铺或 API 可能不支持所选指标/维度。请减少指标重试。');
        }
        const table = tableSchema.safeParse(parsed.data.shopifyqlQuery.tableData);
        if (!table.success)
            throw new AppError('INVALID_RESPONSE', 'Shopify 未返回有效报表表格；不能将其解释为零。');
        return { table: table.data, hasWarnings: Boolean(parsed.data.shopifyqlQuery.parseWarnings?.length) };
    }
}
//# sourceMappingURL=shopify.js.map