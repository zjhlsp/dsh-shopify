# Shopify 经营复盘插件：第一阶段设计

依据：用户已确认前一轮方案并要求开始。先内部验证，保留未来产品化能力。

## 交付范围

Node.js 22+ / TypeScript 本地 stdio MCP 服务，通过 DSH 官方 MCP 客户端接入。单个进程固定绑定一个店铺和一个授权身份；仅适合可信本地用户，不作为多用户服务暴露。模型由 Harness 提供，本项目不保存 DeepSeek API Key。

四个工具：指标目录、连接与数据状态、受控指标查询、等长周期比较。支持 sales 数据集的总销售额、净销售额、毛销售额、订单数、官方客单价、折扣、退货销售调整。维度：商品 ID、销售渠道、配送国家；按天趋势。明确商品 ID 稳定分组，不以名称作为唯一键。无任意 SQL、GraphQL、客户明细或写入能力。

每个查询周期 1–30 个自然日；日期为 YYYY-MM-DD，首尾包含，按 Shopify 店铺时区解释。允许显式历史日期；“最近 30 天”是默认场景而非 API 历史权限声明。拒绝未来日期、无效日期、倒置范围、不等长或重叠比较。默认不自动推断日期，先查询状态取得店铺本地日期。今天的数字明确标注未完成。

查询基于 ShopifyQL / Admin GraphQL API 2026-10，必须验证 read_reports；Level 2 权限以实际报表探针为准。不得在缺少权限时自动回退到另一套订单统计口径。缓存默认 60 秒，可强制刷新；按进程店铺和完整查询隔离，最多 100 条。返回查询时间、来源、时区、币种、缓存标识和源数据水位未知的说明。

周期比较用 decimal.js，金额保留十进制字符串，变化率基期为零或负数时返回 null 并说明。维度贡献只允许可加总金额指标，独立查询全店总额；完整维度结果未取得或分组金额不与总额核对时拒绝贡献计算。最多 1000 个维度行，达到上限保守判定可能截断。零、缺失值和空表不得混同；不编造因果关系。

## 模块边界

- config：环境配置、域名和参数验证；凭据不进入工具输出。
- catalog/query：中文业务口径、Zod 输入约束和固定查询构建。
- shopify：固定 HTTPS 端点、超时、错误分类、响应结构校验。
- analytics：元数据、缓存、查询结果、比较和差异贡献。
- server/cli：MCP 工具注册、stdio、doctor；仅 stderr 输出启动错误。
- tests/scripts：独立预期值测试、模拟 Shopify 响应的协议集成、明确标注的离线演示。

## 验证与限制

自动验证请求边界、日期跨月和时区、精确金额、零基期、缺少权限、GraphQL HTTP 200 错误、超时、重定向、缓存、截断、MCP 错误和 stdio 启动。真实店铺凭据未提供前，只声明离线/协议测试通过。真实对账与 Harness 会话验收需本地授权后进行。

本轮不含 OAuth 安装流程、公开 Shopify 应用、多租户、定时推送、广告和成本接入、库存预测、自动写入，也不申请或部署外部资源。

## 官方依据（2026-11-29 核查）

- https://shopify.dev/docs/apps/build/shopifyql/graphql-admin-api
- https://shopify.dev/docs/api/shopifyql/latest/schemas/sales_revenue/sales
- https://shopify.dev/docs/api/shopifyql/latest/syntax/since-until-during
- https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/mcp/mcp-client/README.md
