---
name: verify
description: 根据 engineering-skills 的改动验证 Skill 文档、模板与单文件交互 HTML 的行为，在交付或排查回归时使用。
---

# 验证 engineering-skills

根据验收项、`git status --short` 和相关 diff 选择检查。记录工作区、提交、未提交改动和环境。默认只读，安装依赖、发布和写入真实数据遵循用户授权。

## 基础检查

本仓库为纯文档与模板仓库，无构建或测试依赖。按改动核对：

1. `skills/` 各目录独立复制后，`SKILL.md` 与 `references/*.md` 内的相对链接均有效且不越界；
2. `to-goal` 模板编号一致且无 HTML 锚点；
3. `code-review` 模板不含 `esk-demo` 且结构完整；
4. 单文件 HTML 模板的外部 CDN 均固定版本并带 SHA-384 SRI 哈希；
5. 各插件清单 JSON 语法有效；
6. 项目本地 `.agents/skills/verify/` 与仓库现状一致。

## Skill 行为

在隔离目录保留基线。获准时让全新子 Agent 加载待测 Skill，只提供任务、输入和权限边界。对照回复、文件差异和独立复跑结果，注明未试用的场景。

- `to-goal` 验证分轮追问、只读规划边界、`goal.md` 结构（含 `R#`/`AC#`/Slices/停止条件/执行提示词）及按需单文件 `demo.html`。
- `code-review` 隔离题目与答案，分别评估结论、证据和复审归因；涉及 `goal.md` 时核对可选衔接而不强依赖。
- `create-formal-verify-skill` 核对新建与维护两种模式、不修改业务代码边界、破坏变体证明能报错、`sync commit` 推进规则，以及无 `/statechart` 等外部斜杠命令耦合。

## 单文件 HTML 模板

修改 `skills/to-goal/assets/demo-template.html` 或 `skills/code-review/assets/report-template.html` 时：

1. 在浏览器（或无头 Chrome）打开模板，确认 CDN 脚本通过 SRI 校验且 React 正常渲染。
2. 检查交互操作（置顶/保存/拒绝/重置，或步骤切换/仅阻塞筛选）、浅/深主题、桌面与窄屏布局及控制台无报错。
3. 单独说明视觉与体验检查范围，行为/DOM 检查不能证明视觉质量。

## 结果

按场景记录操作、预期、实测与缺口。失败时保留命令、退出码和关键输出，区分产品回归、环境阻塞和未执行。
