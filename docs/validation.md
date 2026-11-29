# 实现与验证记录

日期：2026-11-29。

## 执行记录

- Task 1：查询契约、日期、配置、指标目录；先运行测试观察缺失模块，完成后 7 项通过。
- Task 2：Shopify transport、缓存、比较与贡献；先运行新增测试观察缺失模块，完成后 23 项通过。
- Task 3：MCP server、stdio CLI、doctor、示例；先运行新增测试观察缺失模块，完成后 27 项通过，类型检查和构建成功。
- 离线演示：MCP 返回净销售额差额 `-2000.2`，商品差额 `-3000.2` / `1000`，与人工计算一致。仅模拟数据。

## 独立审查与最终验证

- 独立审查发现 5 个 P2 问题；新增 7 项回归测试，先观察失败，再完成修复。
- 已修复：跨查询币种/时区变化导致混算；空分组被当成零活动；JSON 数字金额精度丢失；状态探针忽略指标列验证；数字商品 ID 舍入。
- `npm run check`：最终 34/34 测试通过，TypeScript 检查和构建通过。
- 编译后 stdio 服务从 `/tmp` 启动，通过 MCP SDK 完成初始化、四个工具发现和指标目录查询。
- `npm run demo`：通过内存 MCP 协议验证模拟周期变化；与真实 Shopify 和模型连接无关。
- `npm audit --omit=dev`：0 个已知漏洞。
- `npm pack --dry-run`：只包含显式白名单文件，不包含 `.env`；`git check-ignore .env` 确认凭据配置被忽略。
- 无搁置的审查缺陷。真实 Shopify MCP 验收已通过，Harness 实际模型会话仍待验收。

## 实施决定

- 原始目录为空且非 Git 仓库，在原目录初始化 `feat/shopify-analytics`；没有需要隔离的已有修改。
- 已获用户“开始”授权，沿用已确认设计直接实施，不为文档格式再次要求批准。
- 官方 2026-10 文档将 `returns` 标为弃用，改用 `sales_reversals`，并明确它不是支付退款流水。
- 商品按稳定 ID 分组，本版未申请产品目录权限补充名称；若运营试用需要可后续增加。
- 通过 stdio MCP 接入 DSH，核心不绑定 DSH 内部接口；不修改本机全局插件配置。
- 无真实授权配置前不运行真实报表查询；本地 `.env` 不提交、不打包。
- 对官方金额字符串契约采取严格校验；如果实际接口返回 JSON 数字，将明确失败，需要先确认无损解析方案，不猜测补救。

## 真实 Shopify MCP 验收（2026-11-29）

- 用户完成本地凭据配置后，首次连接遇到域名别名与 Shopify 返回标准域名不同。分别向两个 Shopify 域名发起只读身份查询，核实相同 shop ID 后，仅更新本地 `.env` 的店铺域名，未改变 Token。
- `npm run doctor`：实际授权成功，read_reports 可用，净销售额报表探针通过。店铺币种 USD，时区 America/Los_Angeles。
- 通过编译后的 stdio MCP 子进程执行 8 次真实工具调用：连接状态、昨日 7 项指标、最近 7 个完整日汇总、日趋势、前后两周比较、商品 ID 排名、配送国家排名和销售渠道变化贡献。全部成功，无 stderr 输出。
- 最近 7 个完整自然日：净销售额和订单数逐日加总，与独立全店汇总查询精确相等。
- 销售渠道贡献通过内部完整性及金额核对；商品 Top 10 明确标注可能截断，未将其当作全店总额。
- 测试日期取自店铺本地日期：昨日为 2026-11-28，近 7 日为 2026-11-22 至 2026-11-28，基期为 2026-11-15 至 2026-11-21。
- 详细业务数据仅写入 `.local/live-validation.json`（Git 忽略，文件权限 0600）；不提交店铺营业数字。

## 剩余验收

- 以上核对是 API 查询之间的一致性验证，尚未人工比对 Shopify 后台可视报表。
- 原生插件的 DSH Web 会话验收已完成（见下文）；本机 Desktop profile 的原生插件安装和会话仍需在桌面端完成。
- 不声称已验证多店铺、公开应用、OAuth、广告归因或付费需求。

## Harness 桌面接入（2026-11-29）

- 找到本机 `/Applications/DeepSeek Harness.app`，安装版本 `0.2.2-rc.5`，使用其自带 CLI 验证配置组合。
- Desktop profile 的现有模型和界面设置得到保留；增加 `mcp-manager.config.servers.shopify`，原文件备份到项目 `.local/desktop-cordis.before-shopify.yml`。
- 确认桌面 Host 启动了本项目编译后的 MCP 子进程。配置中没有嵌入 Token。
- 额外 headless 测试在默认 API 路由报 `MISSING_CREDENTIAL`，使用桌面版相同账号模型选择后报 `ACCOUNT_SIGN_IN_REQUIRED`。没有复制账号凭据或修改账号验证策略。
- 界面控制工具返回 `Computer Use permissions are not granted`。未绕过系统界面控制权限；无法自动发送桌面验收对话。
- 已准备 `docs/harness-quickstart.md`，包含第一条查询、周期比较追问和排查步骤。桌面模型工具调用和最终答案的人工验收仍待完成。

## 原生桌面插件 0.2.0（2026-11-29）

- 交付改为 `dsh.bundle` 原生插件，含 Host 工具与 Client 配置页，现有 MCP CLI 保留兼容。源码接口按 `dsh-v0.2.2-rc.5` 核对。
- 用户已明确要求原生安装、店铺和 Token 配置后直接使用；沿用此授权实施，不重复设计确认。
- `npm run check`：42 项测试通过，Host/Client TypeScript 检查和构建通过。
- 独立代码审查发现旧凭据损坏导致无法输入新凭据恢复的 P2 问题；先复现，再修复并补上回归测试。
- 实际 DSH 集成发现 Zod JSON Schema 带有不可枚举的函数属性，模型工具投影拒绝；改为纯 JSON 数据，并通过真实 Cordis + DSH ToolsService 测试原生 schema 投影和卸载撤销。
- 使用本机 DSH 自带 CLI、独立 DSH_HOME 和测试 profile 安装 tgz，启动同版本官方 Web 界面。未替换用户 Desktop profile 的现有设置或旧 MCP 服务。
- 配置接口以真实授权完成店铺身份和报表验证、保存及只读状态回读。回读不包含 Token；未登录 POST 返回 HTTP 401。凭据文件权限为 0600。
- 通过 Host 注册表调用四个原生工具中的目录、状态和查询，昨日净销售额/订单数/客单价真实查询成功。所有四个工具均可被模型端 schema 枚举。
- 停用 bundle 后，四个工具全部撤销，配置接口返回 HTTP 404；重新启用后报表状态验证成功。重启隔离 Host 后配置保留。
- 通过 Chrome 对官方 DSH Web 页面进行 UI 验收：插件列表与详情表单出现，非法域名提交显示明确错误；已保存的店铺状态可读，Token 输入为空；点击“检查连接”显示报表权限验证成功。该结果不冒充 Electron 桌面窗口点击验收。
- 2026-11-29 17:23（北京时间），在隔离 DSH Web 会话使用 DeepSeek-V4.1-Flash 完成昨日经营指标问答，轨迹明确显示 `shopify_get_data_status`、`shopify_get_metric_catalog`、`shopify_query_metrics` 三次原生调用。答案附日期、币种、时区、查询时间及缓存/水位警告。未读取本地文件，不复制模型账号凭据。
- 业务结果留在 `.local/plugin-live-validation.json` 和 `.local/plugin-native-tools-validation.json`，不提交或打包。
- 安装包经过白名单审查，排除 `.env`、`.local`、测试适配器和真实凭据。未发布 npm 或插件市场。

剩余限制：Electron 桌面端仍需用户通过“添加插件”安装最终包；Shopify 后台可视报表人工对账尚未完成。DSH Web 与 Desktop 共用插件与 UI 接口，但两者验收状态分别记录。
