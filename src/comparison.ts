import { Decimal } from 'decimal.js';
import type { Metric, Dimension } from './catalog.js';
import type { Row } from './shopify.js';
import { AppError } from './errors.js';

const D = Decimal.clone({ precision: 50, rounding: Decimal.ROUND_HALF_UP });

export function numberValue(value: unknown): Decimal {
  if ((typeof value !== 'string' && typeof value !== 'number') ||
      (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER)) ||
      !/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(String(value)) || String(value).length > 100) {
    throw new AppError('INVALID_METRIC', '指标为空、非数值或精度不可确认；不能当作零或用于比较。');
  }
  const number = new D(value);
  if (!number.isFinite() || number.abs().gte('1e30')) throw new AppError('INVALID_METRIC', '指标值超出本版支持的精确计算范围。');
  return number;
}

export function difference(current: unknown, previous: unknown) {
  const a = numberValue(current);
  const b = numberValue(previous);
  const delta = a.minus(b);
  return {
    current: a.toFixed(), previous: b.toFixed(), delta: delta.toFixed(),
    percentChange: b.gt(0) ? delta.div(b).times(100).toDecimalPlaces(4).toFixed() : null,
    rateUnavailableReason: b.isZero() ? 'zero_baseline' : b.isNegative() ? 'negative_baseline' : null,
  };
}
export type Difference = ReturnType<typeof difference>;
export type Summary = Partial<Record<Metric, Difference>>;

export function summarize(current: Row[], previous: Row[], metrics: Metric[]): Summary {
  if (current.length !== 1 || previous.length !== 1) throw new AppError('NO_DATA', '全店汇总没有返回唯一一行；无法可靠计算变化。');
  return Object.fromEntries(metrics.map((metric) => [metric, difference(current[0]![metric], previous[0]![metric])]));
}

function groupRows(rows: Row[], dimension: Dimension): Map<string | null, Row> {
  const map = new Map<string | null, Row>();
  for (const row of rows) {
    const value = row[dimension];
    if (value === undefined || (typeof value === 'number' && !Number.isSafeInteger(value))) throw new AppError('INVALID_RESPONSE', '维度标识缺失或精度不可确认。');
    const key = value === null ? null : String(value);
    if (map.has(key)) throw new AppError('INVALID_RESPONSE', '报表返回重复维度键，无法可靠比较。');
    map.set(key, row);
  }
  return map;
}

export function contributions(current: Row[], previous: Row[], summary: Summary, dimension: Dimension, metrics: Metric[], limit: number) {
  const a = groupRows(current, dimension);
  const b = groupRows(previous, dimension);
  for (const metric of metrics) {
    const currentSum = current.reduce((sum, row) => sum.plus(numberValue(row[metric])), new D(0));
    const previousSum = previous.reduce((sum, row) => sum.plus(numberValue(row[metric])), new D(0));
    if (!currentSum.eq(summary[metric]!.current) || !previousSum.eq(summary[metric]!.previous)) {
      throw new AppError('NON_RECONCILING_BREAKDOWN', '分组汇总与全店数字不一致，可能存在口径差异或数据更新；已停止贡献分析，请刷新或查询已结束周期。');
    }
  }
  const rows = [...new Set([...a.keys(), ...b.keys()])].map((key) => ({
    dimensionValue: key,
    metrics: Object.fromEntries(metrics.map((metric) => {
      // Absence means zero only after BOTH complete grouped tables reconcile to their totals.
      const result = difference(a.has(key) ? a.get(key)![metric] : '0', b.has(key) ? b.get(key)![metric] : '0');
      const totalDelta = numberValue(summary[metric]!.delta);
      return [metric, { ...result, contributionPercent: totalDelta.isZero() ? null : numberValue(result.delta).div(totalDelta).times(100).toDecimalPlaces(4).toFixed() }];
    })) as Partial<Record<Metric, Difference & { contributionPercent: string | null }>>,
  }));
  const firstMetric = metrics[0]!;
  rows.sort((x, y) => numberValue(y.metrics[firstMetric]!.delta).abs().cmp(numberValue(x.metrics[firstMetric]!.delta).abs()));
  return { rows: rows.slice(0, limit), totalGroups: rows.length, omittedGroups: Math.max(0, rows.length - limit), rankedBy: firstMetric };
}
