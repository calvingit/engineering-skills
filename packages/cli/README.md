# Engineering Skills CLI

临时运行 `npx engineering-skills@0.1.0 doctor`，或使用 `npm install -g engineering-skills` 安装 `esk` 命令。CLI 和 Agent Skills 可分别安装。

Node.js 22+。用 `esk --help` 查看命令，`esk doctor --json` 核对包名、版本和 Pele 依赖。开发时直接运行 `node bin/esk.mjs`。

- `esk spec extract spec.html [--section ID] [--json]` 读取正文，`esk spec validate spec.html` 同时检查编号、链接、覆盖范围、图表数据和交互演示所需的文档结构。
- `esk spec enhance spec.html --output preview.html` 为手写 HTML 原型注入主题与图表。明确指定 `--in-place` 时才覆盖原文件。
- 手写 HTML 必须声明 `lang="zh-CN"` 或 `lang="en"`，CLI 本地化控件而不翻译正文。规格仅展示内容和交互演示，意见通过 Codex 内置批注或对话发送。
- `esk spec render spec.md spec.html` 或 `esk spec render spec.md --output spec.html` 将受限 Markdown 编译为离线交互页，`validate` 和 `extract` 也接受 Markdown。语法与示例见 [规格模板](../../skills/to-spec/assets/spec-template.md)、[交互式模板](../../skills/to-spec/assets/interactive-spec-template.md)和[演示格式](../../skills/to-spec/references/interactive-demo.md)。仅编译带有规格头的 `.md`，输出路径必须尚不存在。需要自定义脚本的复杂原型使用手写 HTML 路径。
- `esk review validate review.md` 检查统一 Markdown 报告，`esk review render review.md --output review.html` 生成离线报告。报告以 Markdown 为唯一来源，不需要中间 JSON。契约与示例见[交互式审查报告](../../skills/code-review/references/interactive-report.md)和[示例](../../skills/code-review/assets/example.md)。
- `esk review compare previous.md current.md --output history.md` 比较同范围、同基线的报告，并在 Markdown 中追加历史与当前 `复审` 结果。
- `esk review publish review.md PR_URL --dry-run` 仅核对本地参数。实际发布需要明确授权和 GitHub 工具。


报告意见通过 Codex 批注或对话提供。无意见不代表批准、接受风险或授权修复。只打开可信的本地规格。
