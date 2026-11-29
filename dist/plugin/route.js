import { z } from 'zod';
import { AppError, safeError } from '../errors.js';
const requestSchema = z.object({
    type: z.literal('client-request'), rpcId: z.string().min(1).max(100), method: z.literal('dsh-shopify'),
    payload: z.discriminatedUnion('action', [
        z.object({ action: z.literal('describe') }).strict(),
        z.object({ action: z.literal('check') }).strict(),
        z.object({ action: z.literal('disconnect') }).strict(),
        z.object({ action: z.literal('save'), shop: z.string().max(255), accessToken: z.string().max(4096) }).strict(),
    ]),
}).strict();
async function readBody(request) {
    const reader = request.body?.getReader();
    if (!reader)
        throw new AppError('INVALID_INPUT', '请求缺少内容。');
    const chunks = [];
    let bytes = 0;
    try {
        while (true) {
            const part = await reader.read();
            if (part.done)
                break;
            bytes += part.value.length;
            if (bytes > 8192) {
                await reader.cancel();
                throw new AppError('INVALID_INPUT', '配置内容过长。');
            }
            chunks.push(part.value);
        }
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }
    finally {
        reader.releaseLock();
    }
}
// Only register through Connection.fetch: it authenticates the carrier and rejects non-owner peers.
export function configurationRoute(controller) {
    return async (request) => {
        let rpcId = 'invalid-request';
        try {
            const raw = await readBody(request);
            const correlation = z.object({ rpcId: z.string().min(1).max(100) }).safeParse(raw);
            if (correlation.success)
                rpcId = correlation.data.rpcId;
            const data = requestSchema.parse(raw);
            rpcId = data.rpcId;
            const input = data.payload;
            const value = input.action === 'describe' ? await controller.describe()
                : input.action === 'check' ? await controller.check(request.signal)
                    : input.action === 'disconnect' ? await controller.disconnect()
                        : await controller.save({ shop: input.shop, accessToken: input.accessToken }, request.signal);
            return Response.json({ type: 'server-response', rpcId, result: { ok: true, value } }, { headers: { 'Cache-Control': 'no-store' } });
        }
        catch (error) {
            const diagnostic = request.signal.aborted
                ? { code: 'CANCELLED', message: '操作已取消，请重新检查连接状态。' }
                : error instanceof z.ZodError || error instanceof SyntaxError
                    ? { code: 'INVALID_INPUT', message: '配置请求无效，请检查店铺和 Token。' }
                    : safeError(error);
            return Response.json({ type: 'server-response', rpcId, result: { ok: false, error: { code: diagnostic.code, message: diagnostic.message, details: {} } } }, { headers: { 'Cache-Control': 'no-store' } });
        }
    };
}
//# sourceMappingURL=route.js.map