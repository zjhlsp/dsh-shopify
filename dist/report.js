import { metrics } from './catalog.js';
import { numberValue } from './comparison.js';
import { AppError } from './errors.js';
/** Shared boundary validation for both health probes and user-visible reports. */
export function validateReport(table, input) {
    const required = [...input.metrics, ...(input.groupBy === 'total' ? [] : [input.groupBy])];
    const columns = new Set(table.columns.map((column) => column.name));
    if (required.some((name) => !columns.has(name)))
        throw new AppError('INVALID_RESPONSE', '报表缺少请求的指标或维度列。');
    if (input.groupBy === 'total' && table.rows.length > 1)
        throw new AppError('INVALID_RESPONSE', '全店汇总返回了多行，无法识别总额。');
    return table.rows.map((row) => {
        if (required.some((name) => !(name in row)))
            throw new AppError('INVALID_RESPONSE', '报表行缺少请求的字段。');
        const result = {};
        for (const metric of input.metrics) {
            const value = row[metric];
            if (value === null) {
                result[metric] = null;
                continue;
            }
            if (metrics[metric].unit === 'money' && typeof value !== 'string') {
                throw new AppError('INVALID_METRIC', '金额必须由 Shopify 以十进制字符串返回；JSON 数字可能已经丢失精度，已停止计算。');
            }
            const number = numberValue(value);
            if (metrics[metric].unit === 'count' && !number.isInteger())
                throw new AppError('INVALID_METRIC', '订单数必须为整数。');
            result[metric] = typeof value === 'string' ? value : number.toFixed();
        }
        if (input.groupBy !== 'total') {
            const value = row[input.groupBy];
            if (typeof value === 'number' && (input.groupBy !== 'product_id' || !Number.isSafeInteger(value))) {
                throw new AppError('INVALID_RESPONSE', '维度标识格式错误或精度不可确认；商品 ID 必须使用字符串或安全整数。');
            }
            result[input.groupBy] = value === null ? null : String(value);
        }
        return result;
    });
}
//# sourceMappingURL=report.js.map