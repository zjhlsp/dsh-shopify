# Shopify 原生 DSH 桌面插件

用户确认的交付目标：在 DSH 桌面端安装插件，在插件页面配置店铺和 Admin API Token，保存后直接在会话中使用。既有 MCP 服务仅是可复用的数据层，不是本次交付形态。

## 方案

采用原生 Cordis Host 插件 + DSH Client 配置页 + `dsh.bundle` 安装包。直接注册四个 Shopify 工具，复用 AnalyticsService；不要求用户运行 MCP 服务、修改 YAML 或安装 Node。

备选：bundle 包装现有 stdio MCP（少改查询层，但增加子进程和 Node 路径管理）；仅发布 MCP（不满足桌面配置体验）。本次选原生工具插件。

兼容目标为本机 DSH 0.2.2-rc.5，参考源码 tag `dsh-v0.2.2-rc.5`。不假设最新主分支接口可用。

## 用户流程

1. 插件页面添加构建好的本地 tgz 包，启用 Shopify 报表助手。
2. 插件详情页呈现店铺域名、密码形式的 Token 输入和“验证并保存”。支持短店名和 myshopify.com 域名；拒绝任意 URL、路径或自定义域名。
3. Host 实际验证店铺身份及报表权限。成功后将店铺与 Token 一起保存，展示域名、币种、时区和检查时间。
4. 重启后保留配置；Token 不回填到浏览器，不写入聊天或普通配置。空 Token 仅可复用同一已配置店铺的凭据。
5. “检查连接”重新检查现有授权；“断开并删除凭据”删除本插件凭据。
6. 启停和卸载由 DSH 插件管理器处理；停用撤销工具和配置接口。卸载默认保留凭据，用户可先断开删除。

## 边界与安全

单店铺、只读，沿用已有七个指标、四种分组及比较能力。保存一个 DSH credential record，确保店铺和 Token 原子替换；不使用环境文件作为插件配置。凭据库是 DSH 本机私有文件，不声称为操作系统钥匙串或加密库。

配置接口通过 DSH Connection 的 owner-only exact Fetch route 承载，在 Desktop 现有 transport 内工作，不新开端口。严格校验消息、限制输入长度；返回固定安全错误，不返回 Token。保存和断开串行，取消的验证不得提交；配置变化撤销旧缓存、取消旧请求。工具参数中不存在任意 GraphQL、URL 或凭据字段。

## 验收

- 打包内容不含 .env、.local、绝对工作区路径或真实店铺凭据。
- 在隔离 DSH profile 安装包，确认 bundle/Host/client 构建、四个工具、配置接口以及停用撤销行为。
- 测试无配置、错误凭据、权限不足、取消、换店、缓存隔离、配置持久化及不回传 Token。
- 使用已有本地授权进行只读真实验证；不在终端输出 Token。
- UI 自动化受系统权限限制时明确记录，不能把单元测试当作已在桌面点击验收。

## 来源

- DSH `docs/user/develop/basic/publish.md`
- DSH `packages/client/ui-plugin-manager/README.md`：`plugins.bundle.config`
- DSH `packages/client/connection/README.md`：认证与 owner-only exact Fetch routes
- DSH `packages/credentials/credentials/README.md`：durable records
- DSH `packages/core/tools/README.md`：原生工具注册与生命周期
