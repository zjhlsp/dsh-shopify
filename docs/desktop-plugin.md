# Shopify 报表助手：DSH 桌面插件

这是一个原生 DSH bundle，包含查询工具和插件配置页。安装后不需要启动 MCP 进程、编辑环境文件或安装 Node.js。

## 安装

兼容版本：DeepSeek Harness `0.2.2-rc.5`。其他版本尚未验证。

1. 打开 DSH 侧栏的「插件」，选择「添加插件」。
2. 输入 `github:zjhlsp/dsh-shopify#main`，按 DSH 提示安装并启用。也可以输入构建产物 `dsh-shopify-0.2.0.tgz` 的本地绝对路径。
3. 打开「Shopify 报表助手」详情页，即可看到店铺配置表单。如果 DSH 提示需要重启，结束当前任务后重启应用。

开发者在项目目录运行 `npm ci && npm run check && npm run pack:plugin` 生成 `.local/dsh-shopify-0.2.0.tgz`。本项目尚未发布到公共 npm 或插件索引；不要用裸包名安装一个未核实的同名包。

### 从 Git 仓库安装

仓库已包含 `dist/` 编译产物，不需要 `prepare` 安装脚本或手工配置构建白名单。DSH 仍需下载仓库和运行依赖；私有仓库要求本机 Git 已有读取权限。

如果使用 CLI，可安装到指定 profile（将 `my-profile` 替换成自己的 profile 名）：

```sh
dsh plugin --profile my-profile add github:zjhlsp/dsh-shopify#main
```

为了复现已验证版本，可将 `#main` 换成完整提交 SHA。安装不会把店铺或 Token 写入 Git 仓库；凭据仍在下面的插件配置页填写。切换到新提交后，按 DSH 提示更新或重新安装，必要时重启。

## 连接店铺

- 店铺域名：`your-store.myshopify.com` 或短店名 `your-store`，不是显示名称、自定义域名或 Shopify 后台 URL。
- Admin API Access Token：已安装到该店铺的 Shopify 应用的访问令牌，不是 Client ID / Client Secret。
- 应用需具备 `read_reports` 权限；实际可访问性以验证结果为准。

点击「验证并保存」。插件会检查店铺身份和一次真实报表读取，成功才替换保存的连接。修改失败保留旧连接。更换店铺必须同时填写新店铺 Token；原店铺 Token 留空表示保留。

Token 与店铺一起保存在 DSH 本机凭据库的 `dsh-shopify/connection` record 中。DSH 默认使用用户私有文件，不是系统钥匙串。插件不会将 Token 返回配置页或作为模型输入。

「检查连接」重新验证已有授权。「断开并删除凭据」清除本插件记录与查询缓存。停用插件撤销四个工具及配置接口；卸载保留凭据供重装使用，如需清除，请先断开再卸载。

## 对话中使用

> 先检查 Shopify 店铺连接和指标口径，再查询店铺本地昨天的净销售额、订单数和客单价。实际调用 Shopify 工具，并注明日期、币种、时区和查询时间。

> 最近 7 个完整自然日相比之前 7 天，净销售额变化多少？按销售渠道拆解变化贡献，不把贡献当作原因。

原生工具为 `shopify_get_metric_catalog`、`shopify_get_data_status`、`shopify_query_metrics`、`shopify_compare_periods`。支持七项销售指标、日趋势、商品 ID/销售渠道/配送国家分组，每个周期最多 30 天。

当前为单店铺只读版本，不支持修改订单、多店铺、OAuth 授权或广告/成本/流量指标。源数据刷新水位未知，查询时间不代表 Shopify 已完成数据处理。

## 旧 MCP 配置

此前手工配置过 `shopify` MCP 服务的用户，在确认原生插件可用后可在 DSH 的 MCP 设置里关闭旧服务，避免出现两套同类工具。插件不会自行修改既有 MCP 配置。

## 验收状态

构建、包安装、Host/Client 激活、真实报表及桌面点击验收分开记录在项目的 `docs/validation.md`。工具能读取 Shopify 不代表模型已实际调用；在 DSH 完成上述对话才算模型端验收。
