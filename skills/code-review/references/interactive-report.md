# 交互式审查报告（report.md 与 report.html）

`code-review` 默认只输出 Markdown（对话内联或归档为 `report.md`），不依赖任何 CLI。**`report.md` 是唯一事实源，复审始终只读 `report.md`，不解析 HTML。**

参考 [审查模板](../assets/review-template.md) 与 [单文件交互报告模板](../assets/report-template.html)。

## 何时生成 `report.html`

仅在用户明确要求，或存在以下需要可视化/交互辅助理解的场景时，在 `report.md` 同目录生成单文件 `report.html`：

- 竞态、重试或状态机时序难以靠纯文字说清；
- 需要并排对比「当前实现 vs 修复方案」或变更前后行为；
- 问题较多，需要按「全部 / 仅阻塞」快速筛选阅读。

常规小改动或干净审查直接交付 Markdown 即可，必要时内嵌紧凑的 Mermaid 图。

## `report.md` 结构约定

按 [审查模板](../assets/review-template.md) 组织，**字段按需生成，空章节直接省略**：

- **头部**：审查结论（`REQUEST CHANGES` / `INCONCLUSIVE` / `APPROVE`）、主要原因、审查范围（按需补充仓库、提交或关联 `goal.md`；不强制 40 位 SHA front matter）。
- **审查发现（`F-###`）**：按影响排序，保留稳定 ID 便于复审追踪。
  - 核心字段：位置、严重程度（`critical` / `high` / `medium` / `low`）、是否阻塞（阻塞时写清阻塞理由）、触发与后果、证据。
  - 可选字段：反证与限制、建议方向（有实质内容时再写）。
- **可选章节**：待澄清事项、行为变化、验证结果（仅实际观察到结果时标 `PASS` / `FAIL`）、限制、复审。
- **复审记录**：沿用上一轮 `F-###` 编号，逐项注明 `resolved` 或 `still_present` 及复验证据；修复引入的新回归分配新编号单独列出，不与原问题混淆。

若存在关联的 `goal.md`，可在头部注明路径，在验证结果或发现中直接引用 `R#` / `AC#`；没有 `goal.md` 时照常审查，无需补充。

## 单文件 `report.html` 生成准则

基于 [report-template.html](../assets/report-template.html) 生成单一 HTML 文件，不拆分额外组件或脚本文件：

- **固定版本与 SRI 校验**：沿用模板中已固定版本且带 `integrity`（SHA-384）的 React / ReactDOM / Babel CDN，升级版本时须同步更新哈希。
- **来源标注与隔离**：页头写明「来源：`report.md` · 仅供人类阅读，复审请读 `report.md`」。不要把用户批注或沉默当作批准、风险接受或修复授权。
- **交互与体验**：
  - 顶部展示结论徽标、主要原因与审查范围；
  - 支持按「全部 / 仅阻塞」筛选 Finding，并按影响顺序展示卡片；
  - 对关键竞态/重试/重构问题，提供直观的交互演示或「变更前 vs 变更后」并排对比（优先支持步进/重播/切换状态）；
  - 自适应浅/深主题与窄屏布局；
  - 交互演示只帮助理解问题，不能替代真实执行证据；严禁嵌入凭据、未脱敏客户数据或敏感日志。
- **一致性与反馈**：收到对 `report.html` 的批注或修改意见时，先核对版本与 `F-###` 编号，修订 `report.md`，再按需同步更新 `report.html`。发布到外部平台须先获用户明确授权。
