import { z } from 'zod';
import { dimensions, metricNames, metrics } from './catalog.js';
import { AppError } from './errors.js';

const DAY_MS = 86400000;
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((date) => {
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date && date >= '2000-01-01';
}, '需要有效的 YYYY-MM-DD 日期（2000 年起）。');

export const periodSchema = z.object({ start: dateSchema, end: dateSchema }).strict().refine(
  ({ start, end }) => start <= end && days({ start, end }) <= 30,
  '每个周期必须包含 1–30 个自然日。',
);
export type Period = { start: string; end: string };

const metricList = z.array(z.enum(metricNames)).min(1).max(metricNames.length)
  .refine((values) => new Set(values).size === values.length, '指标不能重复。');

export const querySchema = z.object({
  period: periodSchema,
  metrics: metricList,
  groupBy: z.enum(['total', 'day', ...dimensions]).default('total'),
  limit: z.number().int().min(1).max(1000).default(50),
  fresh: z.boolean().default(false),
}).strict();
export type QueryInput = z.infer<typeof querySchema>;

export const compareSchema = z.object({
  current: periodSchema,
  previous: periodSchema,
  metrics: metricList,
  groupBy: z.enum(dimensions).optional(),
  limit: z.number().int().min(1).max(50).default(10),
  fresh: z.boolean().default(false),
}).strict().refine(({ current, previous }) => days(current) === days(previous) && previous.end < current.start,
  '比较周期必须等长且不重叠，基期必须早于本期。')
  .refine((input) => !input.groupBy || input.metrics.every((name) => metrics[name].additive),
    '维度贡献仅支持可加总金额指标，订单数和客单价只能做全店比较。');
export type CompareInput = z.infer<typeof compareSchema>;

export function days(period: Period): number {
  return (Date.parse(`${period.end}T00:00:00Z`) - Date.parse(`${period.start}T00:00:00Z`)) / DAY_MS + 1;
}

export function localDate(now: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function validatePeriod(period: Period, today: string): void {
  if (!periodSchema.safeParse(period).success || period.end > today) {
    throw new AppError('INVALID_PERIOD', '日期必须真实有效，包含 1–30 个自然日，且不能晚于店铺本地今天。');
  }
}

export function buildQuery(raw: QueryInput): string {
  const input = querySchema.parse(raw);
  const parts = ['FROM sales', `SHOW ${input.metrics.join(', ')}`];
  if (input.groupBy === 'day') parts.push('TIMESERIES day');
  else if (input.groupBy !== 'total') parts.push(`GROUP BY ${input.groupBy}`);
  parts.push(`SINCE ${input.period.start} UNTIL ${input.period.end}`);
  if (input.groupBy !== 'total') {
    parts.push(input.groupBy === 'day' ? 'ORDER BY day ASC' : `ORDER BY ${input.metrics[0]} DESC`);
    parts.push(`LIMIT ${input.limit}`);
  }
  return parts.join(' ');
}
