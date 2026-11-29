import { z } from 'zod';
import { AppError } from './errors.js';
const configSchema = z.object({
    shop: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/),
    accessToken: z.string().min(1).max(4096).regex(/^[\x21-\x7E]+$/),
    apiVersion: z.literal('2026-10'),
    cacheTtlSeconds: z.coerce.number().int().min(0).max(300),
    timeoutMs: z.coerce.number().int().min(100).max(60000),
});
export function loadConfig(env = process.env) {
    const parsed = configSchema.safeParse({
        shop: env.SHOPIFY_SHOP,
        accessToken: env.SHOPIFY_ACCESS_TOKEN,
        apiVersion: env.SHOPIFY_API_VERSION ?? '2026-10',
        cacheTtlSeconds: env.SHOPIFY_CACHE_TTL_SECONDS ?? '60',
        timeoutMs: env.SHOPIFY_TIMEOUT_MS ?? '15000',
    });
    if (!parsed.success) {
        const fields = [...new Set(parsed.error.issues.map((issue) => issue.path[0]))].join(', ');
        throw new AppError('CONFIG_ERROR', `本地配置缺失或无效：${fields}。请参考 .env.example；不要将凭据发送到聊天。`);
    }
    return parsed.data;
}
//# sourceMappingURL=config.js.map