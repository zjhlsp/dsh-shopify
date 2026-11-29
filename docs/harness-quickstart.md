# 在 DeepSeek Harness 中试用 Shopify

## 本机接入状态

已将 `shopify` stdio MCP 服务添加到：

`/Users/jacob/.dsh/profiles/desktop/cordis.patch.yml`

保留了已有模型和界面设置。原配置备份位于项目内 `.local/desktop-cordis.before-shopify.yml`，该目录不进入 Git。Token 仍只在项目 `.env` 内，Harness 配置仅引用环境文件路径。

已观察到 Harness 桌面 Host 启动 `dist/cli.js` 子进程。真实 Shopify 数据已通过独立 MCP 验证，但桌面模型问答尚需完成下面的人工验收。

## 第一条对话

在 **DeepSeek Harness** 中选择一个工作区并新建对话，然后发送：

> 使用 Shopify MCP 检查店铺连接和指标口径。按店铺本地日期，查询昨天的净销售额、订单数和客单价。请实际调用工具，不要读取项目文件来猜测数据。用中文回答，注明日期、币种、时区和数据查询时间。如果工具不可用，请明确告诉我。

应使用的工具：

- `mcp__shopify__get_metric_catalog`
- `mcp__shopify__get_data_status`
- `mcp__shopify__query_metrics`

预期行为：使用店铺 `America/Los_Angeles` 时区、USD 币种，先取得当前本地日期再查询昨日。以工具实际结果为准，回答必须附查询时间。

## 第二条追问

> 最近 7 个完整自然日相比之前 7 天，净销售额变化多少？请按销售渠道拆解变化贡献，区分数据事实和可能原因。只用已取得的 Shopify 数据，不推断广告效果。

应调用 `mcp__shopify__compare_periods`，比较等长的两个周期，不把今天未结束的数据和完整日直接比较。

## 如果没有出现工具

1. 在 Harness 的 MCP 设置中检查名为 `shopify` 的服务。
2. 先在项目目录执行 `npm run doctor`，确认 `reports.available: true`。
3. 如果设置尚未刷新，结束进行中的任务后正常退出并重新打开 Harness。
4. 仍有问题时，提供报错文字；不要发送 `.env` 或 Token。

桌面版账号登录状态不一定可供另外启动的 CLI/headless 进程使用。本次 headless 测试返回 `ACCOUNT_SIGN_IN_REQUIRED`，这不是 Shopify 授权失败，也不意味着桌面版已经退出登录。当前没有更改模型账号或添加 API Key。

## 配置移植

`examples/dsh-desktop.patch.yml` 适用于 Desktop/Web 的 `mcp-manager` 配置。已有其他 MCP 服务时，应只合并 `servers.shopify`，不可覆盖完整服务列表。

`examples/dsh-tool.patch.yml` 使用 `insert`，供独立 headless/sdk profile 的 `--patch` 参数加载。原始 `examples/dsh-mcp.yaml` 是工具条目示例，不能直接当作补丁列表使用。
