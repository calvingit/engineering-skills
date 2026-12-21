# Engineering Skills CLI

临时运行 `npx engineering-skills@1.0.0 doctor`，或使用 `npm install -g engineering-skills` 安装 `esk` 命令。CLI 和 Agent Skills 可分别安装。

Node.js 22+。用 `esk --help` 查看命令，`esk doctor --json` 核对包名、版本和 Pele 依赖。在仓库根目录用 `node packages/cli/bin/esk.mjs` 代替下文的 `esk`，在 `packages/cli/` 下用 `node bin/esk.mjs`。用同一版本渲染、校验和提取规格，避免全局命令与本地版本对 HTML 结构的要求不同。

## 发布

CLI 使用 GitHub Actions 的 npm Trusted Publisher 发布。首次发布前，在 npm 包 Access 设置中添加 GitHub Actions 连接，仓库填写 `calvingit/engineering-skills`，workflow 填写 `publish.yml`，并开启 `Allow npm publish`。发布时不需要本地 OTP 或 npm token。

在 `packages/cli/package.json` 和锁文件中更新版本后推送到 `main`，手动触发：

```sh
gh workflow run publish.yml --ref main
gh run watch --exit-status
```

发布完成后验证 registry 和实际 CLI：

```sh
npm view engineering-skills version dist-tags --json
cd "$(mktemp -d)"
npx --yes --prefer-online engineering-skills@1.0.0 --version
npx --yes --prefer-online engineering-skills@1.0.0 doctor --json
```

- `esk spec extract spec.html [--section ID] [--json]` 读取正文，`esk spec validate spec.html` 同时检查编号、链接、覆盖范围、图表数据和交互演示所需的文档结构。
- `esk spec enhance spec.html --output preview.html` 为已有的完整 HTML 规格注入主题与图表。仅接受 HTML 规格，明确指定 `--in-place` 时才覆盖原文件。Markdown 请用 `spec render`。
- 交给 CLI 的 HTML 规格必须声明 `lang="zh-CN"` 或 `lang="en"`，CLI 本地化控件而不翻译正文。规格仅展示内容和交互演示，意见通过 Codex 内置批注或对话发送。
- `esk spec render spec.md spec.html` 或 `esk spec render spec.md --output spec.html` 将[Markdown 规格](../../skills/to-spec/assets/spec-template.md)编译为离线页面，输出路径必须尚不存在。`validate` 和 `extract` 也直接接受 Markdown。三个命令均无需规格头。
- `esk spec render spec.md spec.html --locale en` 指定英文控件。`--locale` 优先于可选首行 `<Spec locale="zh-CN" />`，两者均支持 `zh-CN` 和 `en`，均省略时使用 `zh-CN`。不支持的语言会报错。
- 可在正文中插入[状态模拟片段](../../skills/to-spec/assets/simulation.md)。需要自定义脚本时另附[独立原型](../../skills/to-spec/assets/interactive-demo-template.html)，直接用浏览器打开。详见[演示格式](../../skills/to-spec/references/interactive-demo.md)。
- `esk review validate review.md` 检查统一 Markdown 报告，`esk review render review.md --output review.html` 生成离线报告。报告以 Markdown 为唯一来源，不需要中间 JSON。契约与示例见[交互式审查报告](../../skills/code-review/references/interactive-report.md)和[示例](../../skills/code-review/assets/example.md)。
- `esk review compare previous.md current.md --output history.md` 比较同范围、同基线的报告，并在 Markdown 中追加历史与当前 `复审` 结果。
- `esk review publish review.md PR_URL --dry-run` 仅核对本地参数。实际发布需要明确授权和 GitHub 工具。


报告意见通过 Codex 批注或对话提供。无意见不代表批准、接受风险或授权修复。只打开可信的本地规格。
