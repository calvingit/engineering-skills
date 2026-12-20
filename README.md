# Engineering Skills

面向软件工程协作的 Agent Skills Monorepo，包含需求澄清、规格实施和代码审查。

## Skills

- `to-spec` 调查现状、澄清需求并产出带 `R#` / `AC#` 编号的规格，默认使用 Markdown，在复杂 UI/UX 变化需要时生成交互式演示。
- `implement-spec` 按已确认规格制定方案、实施并记录逐项验收证据。
- `code-review` 进行证据驱动的代码审查，默认输出 Markdown，并按需将同一份报告渲染为交互式 HTML。意见通过 Codex 批注或对话提供。

## 安装与使用

可复制或链接 `skills/<名称>/`，保留子目录。`to-spec`、`implement-spec` 和 `code-review` 各自包含所需的模板与参考说明，普通 Markdown 输出无需 CLI。

默认规格路径为 `docs/tasks/<日期>-<主题>/spec.md`；复杂 UI/UX 变化可按[交互式 Markdown 模板](skills/to-spec/assets/interactive-spec-template.md)补充演示并生成 `spec.html`。已有规格优先修订原文件。两种格式同时保留时标明权威来源和修订号，需求编号、验收关联及确认状态保持一致。用户通过 Codex 批注或对话提出修改，批注意见不自动定稿或授权实施。

共享 CLI 需要 Node.js 22+。临时使用可运行 `npx engineering-skills@0.1.0 doctor`。常用时可全局安装，命令名为 `esk`。

```sh
npm install -g engineering-skills
esk --help  # 确认包含 spec render，普通 Markdown 需先按模板添加规格头
esk spec render spec.md spec.html
```

规格页仅用于演示。直接用 Codex 批注或对话说明要改的地方，未提出修改的需求和验收项默认同意。未决问题仍需澄清。代码审查的无意见不代表批准、接受风险或授权修复。

## 本地开发

Node.js 22+ 环境在仓库根目录运行以下命令。工作区通过 npm 锁定 Markdown 解析器 marked 和图表库 Pele，只有使用图表的离线文档才会内嵌其脚本和许可证。

```sh
npm ci
npm run cli -- doctor
npm run cli -- spec validate skills/to-spec/assets/interactive-spec-template.md
npm run cli -- spec render skills/to-spec/assets/interactive-spec-template.md /tmp/spec.html
npm run cli -- spec enhance skills/to-spec/assets/interactive-demo-template.html --output /tmp/spec-preview.html
npm run cli -- review render skills/code-review/assets/example.md --output /tmp/review-preview.html
```

在其他目录用 `node <仓库绝对路径>/packages/cli/bin/esk.mjs` 代替 `esk`。详见 [CLI](packages/cli/README.md)、[需求演示格式](skills/to-spec/references/interactive-demo.md)、[交互式审查契约](skills/code-review/references/interactive-report.md) 和[设计说明](DESIGN.md)。

## 验证

- `npm test` 检查命令、独立 Skill 引用和 npm 包内容。
- `npm run test:browser` 需要 Python Playwright 和 Chromium，设置 `CHROMIUM_PATH` 指向浏览器。测试使用模拟发布命令。
- `evals/` 保留代码审查评测，包含刻意构造的缺陷样本。

两个项目的原始历史通过合并提交保留。根目录保留 html-spec 原有的 LICENSE。code-review 导入时没有独立的许可证文件，公开分发前需确认其授权范围。
