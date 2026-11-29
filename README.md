# Shopify 报表助手

原生 DeepSeek Harness 桌面插件。在插件页配置店铺域名与 Admin API Token 后，通过对话查询真实 Shopify 销售报表。

## 安装与使用

适配 DSH 0.2.2-rc.5。在「插件 → 添加插件」输入：

```text
github:zjhlsp/dsh-shopify#main
```

安装并启用后，打开「Shopify 报表助手」详情页，填写店铺域名和 Admin API Token，点击「验证并保存」。用户不需要编辑环境文件或额外安装 Node.js。仓库包含编译产物，无需安装时执行源码构建；也支持安装本地 `dsh-shopify-0.2.0.tgz`。

需要固定版本时，将 `#main` 替换为完整提交 SHA。Git 仓库用于分发插件，店铺和 Token 始终在 DSH 本机配置，不提交到仓库。

完整步骤见 [桌面插件指南](docs/desktop-plugin.md)。本插件尚未发布到公共 npm 或插件索引。

## 能力

- 七项销售指标：净销售额、总销售额、毛销售额、订单数、客单价、折扣、销售冲销。
- 全店汇总、日趋势、商品 ID、销售渠道、配送国家分组。
- 等长周期比较及金额变化贡献，每个周期 1–30 天。
- 返回店铺时区、币种、指标口径、查询时间和数据完整性提示。

四个原生工具：shopify_get_metric_catalog、shopify_get_data_status、shopify_query_metrics、shopify_compare_periods。

## 本地开发

需要 Node.js 22+。运行 npm ci、npm run check，再运行 npm run pack:plugin；安装包生成在 .local/ 下。开发与打包不会自动发布。

修改源码后需一并提交 `npm run build` 生成的 `dist/`。CI 会检查类型、测试、构建及已提交产物是否一致，防止 Git 安装拿到过期代码。

原有 stdio MCP 和 doctor CLI 保留，开发说明见仓库中的 docs/mcp-development.md。桌面插件直接调用共享数据层，不依赖 MCP 子进程。

## 数据与凭据

店铺与 Token 原子保存在 DSH 本机凭据库，验证失败不替换原连接。Token 不返回配置页、不作为模型输入。点击「断开并删除凭据」可清除记录；停用或卸载撤销插件工具，卸载默认保留凭据。

这是单店铺、只读版本。需具备 read_reports 权限及实际报表访问能力。不修改订单，不读取姓名、邮箱或地址，不支持多店铺、OAuth、广告归因或利润计算。聚合业务数据会进入用户配置的模型服务。

查询时间不是 Shopify 数据更新水位；今天的数据尚未完整，API 错误、空结果和 null 不当作零。金额精确计算，维度变化贡献不代表因果。

验收证据记录在仓库 docs/validation.md；桌面模型实际会话和 Shopify 后台人工对账须单独完成。
