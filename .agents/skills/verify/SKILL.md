---
name: verify
description: 根据 engineering-skills 的改动验证 Skill、CLI、规格及审查 HTML 的行为，在交付或排查回归时使用。
---

# 验证 engineering-skills

根据验收项、`git status --short` 和相关 diff 选择检查。记录工作区、提交、未提交改动和环境。默认只读，安装依赖、发布和写入真实数据遵循用户授权。

## 准备与基础检查

1. 在仓库根目录使用 Node.js 22+。依赖缺失时，经授权可在包含本次改动的隔离副本运行 `npm ci --ignore-scripts --no-audit --no-fund`。核对源码一致后从副本根目录验证。
2. 使用 `node packages/cli/bin/esk.mjs doctor` 查看包名、版本、Node 和 `marked`。下文的 `esk` 均指这个本地入口，避免全局命令或 npx 命中其他版本。输出写入新临时目录。
3. 运行一次 `npm test`，检查 CLI、模板、`skills/` 内部引用和 npm 包内容。另行核对项目本地的 `.agents/skills/verify/`。

## Skill 行为

在隔离目录保留基线。获准时让全新子 Agent 加载待测 Skill，只提供任务、输入和权限边界。对照回复、文件差异和独立复跑结果，注明未试用的场景。

- 验收审阅流程用相同任务分别测试普通请求与明确自主授权，核对暂停时点和改动范围。
- 代码审查按 `evals/README.md` 隔离题目与答案，分别评估结论、证据和复审归因。历史回答仅供对照。

## CLI 与规格格式

- 用 `esk spec validate skills/to-spec/assets/spec-template.md` 核对 2 条需求、4 条验收项及编号链接。
- 用 `esk spec render <输入.md> <输出.html>` 渲染实际输入，再用 `spec validate` 和 `spec extract` 对照正文、编号及关联。按改动检查语言和图表。
- 对新输出路径传入 `--locale invalid`，确认非零退出、提示支持的语言，输入完整且没有误导性输出。命令详见 `packages/cli/README.md` 和 `--help`。

## 审查报告与发布

- 对 `skills/code-review/assets/example.md` 执行 `esk review validate <报告.md>` 和 `esk review render <报告.md> --output <输出.html>`。核对发现、证据、限制和导航。
- 复审时对同范围、同基线的报告执行 `esk review compare <前版.md> <新版.md> <历史.md>`，核对历史和复审结果。
- 验证发布用 `esk review publish <报告.md> <PR_URL> --dry-run`。浏览器测试模拟发布，真实发布另需明确授权。

## HTML 与交互

用已配备 Playwright 的 Python 环境，设置 `CHROMIUM_PATH` 指向浏览器可执行文件，运行 `npm run test:browser`。

1. 核对 `packages/cli/tests/review.py` 和 `spec.py` 各自的 PASS。前者失败会跳过后者，有条件时单独运行被跳过的脚本。
2. 打开受影响的 HTML，检查离线加载、导航、桌面及移动布局、主题和相关失败恢复路径。观察控件状态、报错和网络请求。单独说明视觉与体验检查范围。

## 结果

按场景记录操作、预期、实测与缺口。失败时保留命令、退出码和关键输出，区分产品回归、环境阻塞和未执行。
