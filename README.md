# Engineering Skills

面向软件工程协作的零依赖 Agent Skills 仓库，包含目标规划、代码审查和项目验证。

## Skills

- [to-goal](skills/to-goal/SKILL.md) 调查现状，按决策依赖分轮澄清需求与关键技术取舍，规划技术方案、Vertical Slices 和验证方法，产出单一 `goal.md` 与可直接用于自治执行的提示词；按需附单文件交互演示 `demo.html`。
- [code-review](skills/code-review/SKILL.md) 审查变更，复审时区分原问题和新增回归。可按需衔接 `goal.md`（不强依赖），默认输出 Markdown（对话或 `report.md`），按需生成单文件交互式 `report.html`。
- [create-verify-skill](skills/create-verify-skill/SKILL.md) 在目标项目创建或维护本地 `verify`，记录经试跑的操作路径、回归场景和验证边界。
- [create-formal-verify-skill](skills/create-formal-verify-skill/SKILL.md)（手动调用）针对并发、重试、状态机、解析器等高风险区域，在目标项目创建或维护本地形式化验证 Skill，记录覆盖范围与 `sync commit`。

## 安装与使用

可复制或链接 `skills/<名称>/`，保留子目录。各 Skill 自带所需模板与参考说明，无 CLI 或第三方依赖。

- **`to-goal`**：默认将目标任务写入 `docs/tasks/<日期>-<主题>/goal.md`（参考[目标任务模板](skills/to-goal/assets/goal-template.md)）。仅当存在 UI 交互或状态流转歧义时，基于[单文件交互演示模板](skills/to-goal/assets/demo-template.html)生成 `demo.html` 供人类评审；确认规则须回写至 `goal.md`，执行阶段只读纯文本 `goal.md`。
- **`code-review`**：默认直接输出 Markdown（参考[审查模板](skills/code-review/assets/review-template.md)），Finding 字段按需生成。需要交互式筛选或并排对比演示时，基于[单文件交互报告模板](skills/code-review/assets/report-template.html)生成 `report.html`（详见[交互式审查报告](skills/code-review/references/interactive-report.md)）。复审始终只读 `report.md`。
- **`create-verify-skill`**：在目标项目创建或更新验证指引，默认生成 `.agents/skills/verify/SKILL.md`。随后可直接调用 `verify` 验证指定场景，或在 `to-goal` 与自治执行时复用。
- **`create-formal-verify-skill`**：手动调用，为高风险且普通测试难覆盖的模块创建或维护形式化验证 Skill（无外部工具强依赖，不绑定特定验证器）。

单文件 HTML 模板（`demo.html` / `report.html`）使用固定版本且带 SHA-384 SRI 校验的 React / ReactDOM / Babel CDN，无需构建工具。代码审查中的无意见不代表批准、接受风险或授权修复。

## 验证

在本仓库使用 [verify](.agents/skills/verify/SKILL.md) 按改动选择检查：核对 `skills/` 独立复制后的内部相对链接、`goal-template.md` 与 `review-template.md` 结构、单文件 HTML 模板的 CDN SRI 哈希以及各插件清单 JSON 语法。

两个项目的原始历史通过合并提交保留。根目录保留 html-spec 原有的 LICENSE。`create-formal-verify-skill` 改编自 `cursor/plugins` 的 `pstack`（MIT License, Copyright (c) 2026 Lauren Tan）。code-review 导入时没有独立的许可证文件，公开分发前需确认其授权范围。
