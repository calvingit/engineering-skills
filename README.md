# Engineering Skills

面向软件工程协作的 Agent Skills Monorepo，包含需求澄清、规格实施、代码审查和交互式审查。

## Skills

- `to-html-spec` 调查现状、访谈并产出带 `R#` / `AC#` 编号的可离线需求规格。
- `implement-spec` 按已确认规格制定方案、实施并记录逐项验收证据。
- `code-review` 进行证据驱动的代码审查，默认输出 Markdown。
- `interactive-review` 将代码审查结果渲染为可交互 HTML，支持图表、草稿和反馈。

## 安装与使用

可单独复制或链接 `skills/<名称>/`，保留子目录。各 Skill 互不依赖。交互审查需要已有的审查结果，普通 Markdown 审查无需 CLI。

共享 CLI 需要 Node.js 22+。临时使用可运行 `npx engineering-skills@0.1.0 doctor`。常用时可全局安装，命令名为 `esk`。

```sh
npm install -g engineering-skills
esk --version
esk spec serve spec.html
```

## 本地开发

Node.js 22+ 环境在仓库根目录运行以下命令。工作区通过 npm 锁定 Pele，只有使用图表的离线文档才会内嵌其脚本和许可证。

```sh
npm ci
npm run cli -- doctor
npm run cli -- spec validate skills/to-html-spec/assets/spec-template.html
npm run cli -- spec enhance skills/to-html-spec/assets/spec-template.html --output /tmp/spec-preview.html
npm run cli -- review render skills/interactive-review/example.json --output /tmp/review-preview.html
```

在其他目录用 `node <仓库绝对路径>/packages/cli/bin/esk.mjs` 代替 `esk`。详见 [CLI](packages/cli/README.md)、[规格交互](skills/to-html-spec/interactive.md) 和[审查设计](DESIGN.md)。

## 验证

- `npm test` 检查命令、独立 Skill 引用和 npm 包内容。
- `npm run test:browser` 需要 Python Playwright 和 Chromium，设置 `CHROMIUM_PATH` 指向浏览器。测试使用模拟发布命令。
- `evals/` 保留代码审查评测，包含刻意构造的缺陷样本。

两个项目的原始历史通过合并提交保留。根目录保留 html-spec 原有的 LICENSE。code-review 导入时没有独立的许可证文件，公开分发前需确认其授权范围。
