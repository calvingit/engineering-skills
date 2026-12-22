# Engineering Skills

面向软件工程协作的 Agent Skills Monorepo，包含需求澄清、规格实施、代码审查和项目验证。

## Skills

- [to-spec](skills/to-spec/SKILL.md) 调查现状、澄清需求并产出带 `R#` / `AC#` 编号的规格，用 Markdown 维护正文，按需生成 HTML 和交互演示。
- [implement-spec](skills/implement-spec/SKILL.md) 按已确认规格准备验收测试，在对话中展示场景、操作、预期和缺口。默认等用户确认测试后再修改业务代码，明确授权自主实施时可自行审阅并继续。
- [code-review](skills/code-review/SKILL.md) 审查变更，复审时区分原问题和新增回归。默认输出 Markdown，按需将同一份报告渲染为交互式 HTML。
- [create-verify-skill](skills/create-verify-skill/SKILL.md) 在目标项目创建或维护本地 `verify`，记录经试跑的操作路径、回归场景和验证边界。

## 安装与使用

可复制或链接 `skills/<名称>/`，保留子目录。各 Skill 自带所需的模板或参考说明，普通 Markdown 输出无需 CLI。

在目标项目中使用 `$create-verify-skill` 创建或更新验证指引，例如「为这个项目建立登录态迁移的验证流程」。默认生成 `.agents/skills/verify/SKILL.md`。随后可直接用 `$verify` 验证指定场景，或由 `implement-spec` 复用项目已有的验证方法。

默认规格路径为 `docs/tasks/<日期>-<主题>/spec.md`。直接渲染[规格模板](skills/to-spec/assets/spec-template.md)即可得到离线 HTML。需要演示流程动画或微交互时，可在正文中加入 `esk-demo` 块（示例见[内嵌交互示例](skills/to-spec/assets/simulation.md)）。需要整页原型时单独提供，不重复维护需求和验收项。收到反馈后先修订 Markdown，再重新生成页面。批注意见不自动定稿或授权实施。

共享 CLI 需要 Node.js 22+。临时使用可运行 `npx engineering-skills@1.0.0 doctor`。常用时可全局安装，命令名为 `esk`。

```sh
npm install -g engineering-skills
esk --help  # 检查 spec render 和 --locale 支持
esk spec render spec.md spec.html
```

### 发布 CLI

CLI 通过 GitHub Actions 的 npm Trusted Publisher 发布，不在本地保存 npm token。首次发布前，在 npm 包的 Access 设置中添加 GitHub Actions Trusted Publisher，填写仓库 `calvingit/engineering-skills` 和 workflow `publish.yml`，并允许 `npm publish`。

更新 `packages/cli/package.json`、`package-lock.json` 和相关文档中的版本号后，提交并推送到 `main`，再手动触发发布 workflow：

```sh
gh workflow run publish.yml --ref main
gh run watch --exit-status
```

发布 workflow 使用 Node.js 24、最新 npm 和 provenance。发布完成后检查 npm registry：

```sh
npm view engineering-skills version dist-tags --json
npm view engineering-skills@1.0.0 bin dist.tarball --json
```

HTML 规格供阅读与演示。直接用 Codex 批注或对话说明要改的地方，未提出修改的需求和验收项默认同意。未决问题仍需澄清。代码审查的无意见不代表批准、接受风险或授权修复。

## 本地开发

Node.js 22+ 环境在仓库根目录运行以下命令。工作区仅通过 npm 锁定 Markdown 解析器 `marked`，`esk-demo` 演示以离线 `<iframe sandbox="allow-scripts" srcdoc>` 承载，不再打包客户端图表运行时。

```sh
npm ci
npm run cli -- doctor
npm run cli -- spec validate skills/to-spec/assets/spec-template.md
npm run cli -- spec render skills/to-spec/assets/spec-template.md /tmp/spec.html
npm run cli -- review render skills/code-review/assets/example.md --output /tmp/review-preview.html
```

在其他目录用 `node <仓库绝对路径>/packages/cli/bin/esk.mjs` 代替 `esk`。详见 [CLI](packages/cli/README.md)、[需求演示格式](skills/to-spec/references/interactive-demo.md)、[交互式审查契约](skills/code-review/references/interactive-report.md) 和[设计说明](DESIGN.md)。

## 验证

在本仓库使用 [verify](.agents/skills/verify/SKILL.md) 按改动选择检查，例如「用 `$verify` 验证这次规格演示的保存和恢复流程」。

- `npm test` 检查命令、独立 Skill 引用和 npm 包内容。
- `npm run test:browser` 需要 Python Playwright 和 Chromium，设置 `CHROMIUM_PATH` 指向浏览器。测试使用模拟发布命令。
- 发布后的 CLI 可在临时目录中强制在线验证，避免本地 npm 缓存影响结果。

```sh
cd "$(mktemp -d)"
npx --yes --prefer-online engineering-skills@1.0.0 --version
npx --yes --prefer-online engineering-skills@1.0.0 doctor --json
```
- `evals/` 保留代码审查评测，包含刻意构造的缺陷样本。

两个项目的原始历史通过合并提交保留。根目录保留 html-spec 原有的 LICENSE。code-review 导入时没有独立的许可证文件，公开分发前需确认其授权范围。
