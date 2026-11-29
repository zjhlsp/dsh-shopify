# dsh-shopify

让 DeepSeek Harness 使用真实 Shopify 报表回答经营问题的原生桌面插件，包含店铺配置页和四个只读查询工具。原有 MCP CLI 继续保留供开发和兼容使用。

**当前状态：本地开发验证版。** 原生插件的安装、配置和生命周期验收正在进行；已有 Shopify 数据层通过真实 MCP 查询验收。Shopify 后台人工对账和 Harness 实际模型会话仍待验收。离线演示使用明确标记的模拟数据，不会自动替代真实数据。

桌面用户从 DSH「插件 → 添加插件」安装构建好的 `dsh-shopify-0.2.0.tgz`，打开插件详情页，填写店铺域名和 Token，点击「验证并保存」。详见 [桌面插件安装指南](docs/desktop-plugin.md)。下方环境文件配置仅用于开发者和原有 MCP CLI。

## 可以做什么

- 查询净销售额、总销售额、毛销售额、订单数、官方客单价、折扣和销售冲销。
- 查询全店汇总、按天趋势、商品 ID / 销售渠道 / 配送国家排名。
- 比较两个等长周期，计算差额、变化率、金额变化贡献。
- 返回指标口径、币种、时区、查询时间、缓存状态与截断提示。
- 检查授权和真实报表访问能力。

每个周期最多 30 个自然日。范围可以是历史日期，也可以含今天，但未来日期不被接受。模型和会话由 Harness 提供，本项目无需 DeepSeek API Key。原生插件直接注册工具，不通过额外 MCP 子进程。

## 启动

需要 Node.js 22+、npm、一个已经安装并授权的 Shopify 应用。

```bash
cd /Users/jacob/Workspace/project/dsh/dsh-shopify
npm ci
npm run build
```

首次设置时，将 `.env.example` 复制为 `.env`（如果已经存在，不要覆盖）：

```bash
cp -n .env.example .env
chmod 600 .env
```

在本地编辑 `.env`：

```dotenv
SHOPIFY_SHOP=your-store.myshopify.com
SHOPIFY_ACCESS_TOKEN=填写现有的Admin_API_Access_Token
SHOPIFY_API_VERSION=2026-10
SHOPIFY_CACHE_TTL_SECONDS=60
SHOPIFY_TIMEOUT_MS=15000
```

使用 Shopify 原始 `.myshopify.com` 域名，不加 `https://`，不用前台自定义域名。Access Token 不是 API Key / Client ID / Client Secret。不要在聊天中发送 Token。`.env` 已被 Git 和打包列表排除。

服务默认从项目根目录读取 `.env`，与启动时工作目录无关；已有进程环境变量优先于文件。也可以指定：

```bash
node dist/cli.js doctor --env-file /absolute/path/shopify.env
```

验证连接：

```bash
npm run doctor
```

成功时返回店铺、币种、时区、授权 scope 和 `reports.available: true`，退出码为 0；失败返回明确错误并使用非零退出码。探针仅查询店铺本地昨天的净销售额，不输出销售额或凭据。一次探针成功不代表所有指标组合都已验证。

## Shopify 权限

本版使用 **Admin GraphQL API / ShopifyQL**，不是 Storefront API。

- `read_reports`：报表查询权限。
- Shopify 官方还要求 Level 2 受保护客户数据访问资格；根据应用类型和 Shopify 的授权流程配置。
- 仅申请 scope 并不能证明实际可查；`doctor` 会真正运行报表探针。
- 本版不读取订单明细，所以无需为此申请 `read_all_orders`。也没有读订单重算指标的自动回退。
- Token 过期后需要在本地更新，本版未实现 OAuth 安装和自动续期。

权限规则以 [Shopify 官方文档](https://shopify.dev/docs/apps/build/shopifyql/graphql-admin-api) 为准。

## 接入 DeepSeek Harness

本机桌面版配置已添加 Shopify MCP。直接试用见 [Harness 快速验收](docs/harness-quickstart.md)。

先运行 `npm run build`。在 Harness 的设置中添加一个 **stdio MCP 服务**：

| 配置 | 本机值 |
|---|---|
| 服务名 | `shopify` |
| Command | `/opt/homebrew/bin/node` |
| Args | `/Users/jacob/Workspace/project/dsh/dsh-shopify/dist/cli.js`, `serve`, `--env-file`, `/Users/jacob/Workspace/project/dsh/dsh-shopify/.env` |

迁移机器后，用 `command -v node` 确认 Node 路径并修改项目路径。

如果通过 DSH 配置文件管理服务，参考 [examples/dsh-desktop.patch.yml](examples/dsh-desktop.patch.yml)，将 `servers.shopify` 合并到已有 `mcp-manager` 配置，保留其他服务。CLI 的 `--patch` 参数使用 [examples/dsh-tool.patch.yml](examples/dsh-tool.patch.yml) 中的 `insert` 形式。原始 [examples/dsh-mcp.yaml](examples/dsh-mcp.yaml) 是插件条目示例，不是直接可传给 `--patch` 的补丁列表。不要把凭据写进 YAML。

[examples/mcp.json](examples/mcp.json) 供支持 `mcpServers` JSON 格式的其他客户端参考，**不是 DSH 的 YAML 配置格式**。

加载后应出现以下四个工具（Harness 通常增加 `mcp__shopify__` 前缀）：

| 工具 | 用途 |
|---|---|
| `get_metric_catalog` | 获取指标定义与支持范围 |
| `get_data_status` | 检查访问权限、店铺时区和本地日期 |
| `query_metrics` | 查询汇总、趋势、排名 |
| `compare_periods` | 计算周期变化和维度贡献 |

先在 Harness 中问：

> 检查 Shopify 数据连接，告诉我店铺时区和可用指标。然后查询店铺本地昨天的净销售额、订单数和客单价，注明口径和数据时间。

接着问：

> 最近 7 个完整自然日，相比之前 7 天，净销售额变了多少？按商品 ID 找出变化贡献最大的 10 项。给出证据，区分变化贡献和可能原因。

模型会从 status 返回的店铺本地日期推导明确日期再调用查询；服务端不依赖电脑时区。

官方配置参考：[DSH MCP client](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/mcp/mcp-client/README.md)。DSH 仍在快速演进；本机只修改 Desktop profile 并保留了备份，没有修改所有 profile 共用的全局补丁。

## 工具参数示例

`query_metrics`：

```json
{
  "period": { "start": "2026-11-01", "end": "2026-11-07" },
  "metrics": ["net_sales", "orders", "average_order_value"],
  "groupBy": "total",
  "fresh": true
}
```

`groupBy` 可为 `total`、`day`、`product_id`、`sales_channel`、`shipping_country`。分组结果按第一个指标降序排列，日趋势按日期升序。默认最多 50 行，可设置 `limit` 为 1–1000；达到行数上限时保守标注可能截断。全店总额必须单独查询 `total`，不能相加排行榜。

`compare_periods`：

```json
{
  "current": { "start": "2026-11-08", "end": "2026-11-14" },
  "previous": { "start": "2026-11-01", "end": "2026-11-07" },
  "metrics": ["net_sales"],
  "groupBy": "product_id",
  "limit": 10
}
```

不填 `groupBy` 时只比较全店汇总，支持订单数和客单价。分组贡献仅支持可加总金额指标；它强制刷新，最多执行四次报表查询，并将分组金额与独立全店总额核对。超过数据上限或无法核对时明确失败。商品分组目前显示 ID；未增加产品目录权限以读取名称。

## 数字如何解释

- 金额必须由数据源以十进制字符串返回，再按字符串精确计算；未加引号的 JSON 金额会被拒绝，避免解析时已损失精度。不硬编码两位小数。
- 增长率为 `(本期−基期)/基期×100`，最多四位小数；基期为零或负数时返回 `null` 及原因。
- 贡献率为 `分组差额/全店差额×100`，可能为负或超过 100%；全店差额为零时返回 `null`。
- `sales_reversals` 包括退货、退款、取消和编辑等销售冲销，不能当作支付退款流水。
- 客单价直接使用 Shopify 官方指标，不能用净销售额除以订单数替代。
- 配送国家不是 Shopify Market；销售渠道不是广告归因渠道。
- 查询时间不是源数据更新水位，`sourceWatermark: null` 表示未知。
- 包含今天的数据尚未完成；跨请求比较不是原子快照。历史周期也不永久缓存。
- 缓存默认 60 秒，最多 100 个结果，内存中按店铺、币种、时区和完整查询隔离；`fresh: true` 绕过缓存。
- API 错误、空表和 `null` 不会变成零。没有广告、成本或访问量数据时，不回答利润、ROAS、转化率。
- 跨查询币种或时区不一致时拒绝比较；空分组表即使对应全店净额为零，也不能用来证明所有商品都为零。

## 验证与离线演示

```bash
npm run check
npm run demo
```

`check` 包含类型检查、测试和构建。测试通过真实 MCP SDK 的内存及 stdio 传输验证协议；Shopify 网络响应由测试夹具提供。

`demo` 会通过 MCP 查询模拟的两周销售变化，输出结构化计算结果，**不会连接真实店铺或大模型**。普通 `start` / `doctor` 没有模拟模式。

运营试用清单见 [docs/acceptance.md](docs/acceptance.md)，实现与验证记录见 [docs/validation.md](docs/validation.md)。

## 部署边界

这是绑定单店铺、单个可信本地用户的 stdio 服务。拥有本地配置访问权的用户可以读取该授权范围内的数据。本版不提供 HTTP 监听、多用户身份、RBAC、公开 OAuth 安装、自动续期、计费或 Shopify App Store 发布流程。不能直接把它作为多人共享服务暴露。

商家数据会通过工具结果进入 Harness 所配置的模型服务；只返回请求的聚合字段，不读取姓名、地址、邮箱或订单明细。停用时在 Harness 中移除 MCP 服务，并按需要撤销 Shopify 应用授权。
