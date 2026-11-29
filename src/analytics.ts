import type { Config } from './config.js';
import { metrics as catalogMetrics } from './catalog.js';
import { AppError, safeError } from './errors.js';
import { buildQuery, compareSchema, localDate, querySchema, validatePeriod, type Period } from './query.js';
import { contributions, summarize } from './comparison.js';
import { ShopifyClient, type Row, type ShopContext } from './shopify.js';
import { validateReport } from './report.js';

export type QueryResult = {
  rows: Row[];
  metrics: Record<string, unknown>;
  meta: {
    shop: string; currency: string; timezone: string; period: Period; source: string; apiVersion: string;
    query: string; fetchedAt: string; servedAt: string; sourceWatermark: null; cached: boolean;
    includesToday: boolean; possiblyTruncated: boolean; noData: boolean; warnings: string[];
  };
};

function requireCompatibleEvidence(reference: QueryResult['meta'], candidate: QueryResult['meta']): void {
  if (reference.shop !== candidate.shop || reference.currency !== candidate.currency ||
      reference.timezone !== candidate.timezone || reference.apiVersion !== candidate.apiVersion) {
    throw new AppError('INCOMPATIBLE_EVIDENCE', '比较所用报表的店铺、币种、时区或 API 版本发生变化，不能混合计算；请确认店铺设置后刷新。');
  }
}

export class AnalyticsService {
  private contextCache?: { value: ShopContext; expires: number };
  private cache = new Map<string, { result: QueryResult; expires: number }>();

  constructor(private readonly client: ShopifyClient, private readonly config: Config, private readonly clock: () => Date = () => new Date()) {}

  private async context(fresh: boolean, signal?: AbortSignal): Promise<ShopContext> {
    if (!fresh && this.contextCache && this.contextCache.expires > this.clock().getTime()) return this.contextCache.value;
    const value = await this.client.context(signal);
    this.contextCache = { value, expires: this.clock().getTime() + 60000 };
    return value;
  }

  private requireReports(context: ShopContext) {
    if (!context.scopes.includes('read_reports')) throw new AppError('MISSING_SCOPE', '当前应用未获得 read_reports 权限，请更新授权后重试。');
  }

  async status(signal?: AbortSignal) {
    const context = await this.context(true, signal);
    const today = localDate(this.clock(), context.timezone);
    const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
    let reports: { available: boolean; error?: ReturnType<typeof safeError> };
    try {
      this.requireReports(context);
      const input = querySchema.parse({ period: { start: yesterday, end: yesterday }, metrics: ['net_sales'] });
      const probe = await this.client.run(buildQuery(input), signal);
      validateReport(probe.table, input);
      reports = { available: true };
    } catch (error) { reports = { available: false, error: safeError(error) }; }
    return {
      ...context, localToday: today, checkedAt: this.clock().toISOString(), reports,
      apiVersion: this.config.apiVersion, mode: 'single-shop-local-read-only',
      sourceWatermark: null, cacheTtlSeconds: this.config.cacheTtlSeconds,
      note: '可用表示当前净销售额探针成功，不保证每个指标/维度都可用；查询时间不代表源数据更新水位。',
    };
  }

  async query(raw: unknown, signal?: AbortSignal): Promise<QueryResult> {
    const input = querySchema.parse(raw);
    signal?.throwIfAborted();
    const context = await this.context(input.fresh, signal);
    this.requireReports(context);
    const today = localDate(this.clock(), context.timezone);
    validatePeriod(input.period, today);
    const query = buildQuery(input);
    const key = JSON.stringify([context.shop, context.currency, context.timezone, query]);
    const cached = this.cache.get(key);
    if (!input.fresh && cached && cached.expires > this.clock().getTime()) {
      return { ...structuredClone(cached.result), meta: { ...structuredClone(cached.result.meta), cached: true, servedAt: this.clock().toISOString() } };
    }
    const { table, hasWarnings } = await this.client.run(query, signal);
    const rows = validateReport(table, input);
    const includesToday = input.period.end === today;
    const possiblyTruncated = input.groupBy !== 'total' && rows.length >= input.limit;
    const warnings = ['查询时间不代表 Shopify 数据更新完成时间；源数据水位未知。'];
    if (includesToday) warnings.push('包含店铺本地今天，数据仍在增长；与完整历史日的比较不能直接视为经营下降。');
    if (possiblyTruncated) warnings.push('返回行数达到上限，结果可能被截断；不得将这些行相加作为全店总额。');
    if (hasWarnings) warnings.push('Shopify 返回了查询警告；请在正式对账前核查指标兼容性。');
    if (rows.some((row) => input.metrics.some((metric) => row[metric] === null))) warnings.push('部分指标为 null，代表未知或不适用，不是零。');
    const fetchedAt = this.clock().toISOString();
    const result: QueryResult = {
      rows,
      metrics: Object.fromEntries(input.metrics.map((name) => [name, catalogMetrics[name]])),
      meta: { shop: context.shop, currency: context.currency, timezone: context.timezone, period: input.period,
        source: 'Shopify Analytics / ShopifyQL sales', apiVersion: this.config.apiVersion, query,
        fetchedAt, servedAt: fetchedAt, sourceWatermark: null, cached: false, includesToday,
        possiblyTruncated, noData: rows.length === 0, warnings },
    };
    if (this.config.cacheTtlSeconds > 0) {
      this.cache.delete(key);
      if (this.cache.size >= 100) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, { result: structuredClone(result), expires: this.clock().getTime() + this.config.cacheTtlSeconds * 1000 });
    }
    return result;
  }

  async compare(raw: unknown, signal?: AbortSignal) {
    const input = compareSchema.parse(raw);
    // A contribution calculation must reconcile fresh grouped data with fresh totals.
    const fresh = input.groupBy ? true : input.fresh;
    const base = { metrics: input.metrics, fresh };
    const current = await this.query({ ...base, period: input.current }, signal);
    const previous = await this.query({ ...base, period: input.previous }, signal);
    requireCompatibleEvidence(current.meta, previous.meta);
    const summary = summarize(current.rows, previous.rows, input.metrics);
    const evidence = [current.meta, previous.meta];
    let breakdown: ReturnType<typeof contributions> | undefined;
    if (input.groupBy) {
      const groupedCurrent = await this.query({ ...base, period: input.current, groupBy: input.groupBy, limit: 1000 }, signal);
      const groupedPrevious = await this.query({ ...base, period: input.previous, groupBy: input.groupBy, limit: 1000 }, signal);
      requireCompatibleEvidence(current.meta, groupedCurrent.meta);
      requireCompatibleEvidence(current.meta, groupedPrevious.meta);
      if (groupedCurrent.meta.noData || groupedPrevious.meta.noData) throw new AppError('INCOMPLETE_BREAKDOWN', '某个周期没有返回分组行；净额为零不能证明没有正负抵消的活动，已停止贡献计算。可仅比较全店总额。');
      if (groupedCurrent.meta.possiblyTruncated || groupedPrevious.meta.possiblyTruncated) throw new AppError('INCOMPLETE_BREAKDOWN', '维度数据达到 1000 行上限，无法证明完整性；请改用销售渠道、配送国家或仅比较全店总额。');
      breakdown = contributions(groupedCurrent.rows, groupedPrevious.rows, summary, input.groupBy, input.metrics, input.limit);
      evidence.push(groupedCurrent.meta, groupedPrevious.meta);
    }
    return {
      summary, groupBy: input.groupBy ?? null, contributions: breakdown?.rows,
      totalGroups: breakdown?.totalGroups, omittedGroups: breakdown?.omittedGroups, rankedBy: breakdown?.rankedBy,
      evidence,
      notes: [
        '变化率 = (本期 - 基期) / 基期 × 100；基期为零或负数时不输出变化率。百分比保留最多 4 位小数。',
        '贡献率 = 分组差额 / 全店差额 × 100，可能为负或超过 100%；它不是因果归因。',
        '贡献排名按第一个指标的绝对差额降序；只展示前 N 项，省略项数量单独列出。',
        '每个证据查询独立执行，并非原子快照。所有时间、币种、缓存和不完整周期警告仍适用。',
      ],
    };
  }
}
