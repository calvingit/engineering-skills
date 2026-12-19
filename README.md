# Engineering Skills

面向软件工程协作的 Agent Skills Monorepo，包含需求澄清、规格实施、代码审查和交互式审查。

## Skills

- `to-spec` 调查现状、访谈并产出带 `R#` / `AC#` 编号的需求规格，默认使用 Markdown。
- `to-html-spec` 扩展 `to-spec`，输出自包含的静态 HTML 规格，用行为对比、流程图、界面示意和规则表解释需求。
- `implement-spec` 按已确认规格制定方案、实施并记录逐项验收证据。
- `code-review` 进行证据驱动的代码审查，默认输出 Markdown。
- `interactive-review` 将代码审查结果渲染为可交互 HTML，支持图表、草稿和反馈。

## 安装与使用

可复制或链接 `skills/<名称>/`，保留子目录。`to-spec` 和 `code-review` 是核心能力，普通 Markdown 输出无需 CLI。使用 `to-html-spec` 时同时提供 `to-spec`，使用 `interactive-review` 时同时提供 `code-review`；已有匹配结果可直接呈现，无需重复分析或强制生成中间文件。

默认规格路径为 `docs/tasks/<日期>-<主题>/spec.md`；HTML 规格使用 `spec.html`。已有规格优先修订原文件。两种格式同时保留时标明权威来源和修订号，需求编号、验收关联及确认状态保持一致。可在澄清期间展示静态草稿，需求访谈、修改意见和确认均在对话中完成。

共享 CLI 需要 Node.js 22+。临时使用可运行 `npx engineering-skills@0.2.1 doctor`。常用时可全局安装，命令名为 `esk`。

```sh
npm install -g engineering-skills
esk --version
esk spec validate spec.html
```

直接打开规格 HTML 即可离线阅读。模板支持浅色、深色和跟随系统主题、吸顶导航和需求与验收双向跳转。

## 本地开发

Node.js 22+ 环境在仓库根目录运行以下命令。工作区通过 npm 锁定 Pele，只有使用图表的离线文档才会内嵌其脚本和许可证。

```sh
npm ci
npm run cli -- doctor
npm run cli -- spec validate skills/to-html-spec/assets/spec-template.html
npm run cli -- spec extract skills/to-html-spec/assets/spec-template.html --json
npm run cli -- review render skills/interactive-review/example.json --output /tmp/review-preview.html
```

在其他目录用 `node <仓库绝对路径>/packages/cli/bin/esk.mjs` 代替 `esk`。详见 [CLI](packages/cli/README.md)、[HTML 规格](skills/to-html-spec/SKILL.md) 和[审查设计](DESIGN.md)。

## 验证

- `npm test` 检查命令、独立 Skill 引用和 npm 包内容。
- `npm run test:browser` 需要 Python Playwright 和 Chromium，设置 `CHROMIUM_PATH` 指向浏览器。测试使用模拟发布命令。
- `evals/` 保留代码审查评测，包含刻意构造的缺陷样本。

两个项目的原始历史通过合并提交保留。根目录保留 html-spec 原有的 LICENSE。code-review 导入时没有独立的许可证文件，公开分发前需确认其授权范围。
