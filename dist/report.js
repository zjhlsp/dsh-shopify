import { metrics } from './catalog.js';
import { numberValue } from './comparison.js';
import { AppError } from './errors.js';
/** Normalize Shopify report data, preserving monetary precision and handling nulls. */
export function validateReport(table, input) {
    return table.rows.map((row) => {
        const result = {};
        for (const metric of input.metrics) {
            const value = row[metric];
            if (value === null || value === undefined) {
                result[metric] = null;
                continue;
            }
            if (metrics[metric].unit === 'money' && typeof value !== 'string') {
                throw new AppError('INVALID_METRIC', '金额必须由 Shopify 以十进制字符串返回；JSON 数字可能已经丢失精度，已停止计算。');
            }
            result[metric] = typeof value === 'string' ? value : numberValue(value).toFixed();
        }
        if (input.groupBy !== 'total') {
            const value = row[input.groupBy];
            result[input.groupBy] = value === null || value === undefined ? null : String(value);
        }
        return result;
    });
}
//# sourceMappingURL=report.js.map