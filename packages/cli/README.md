# Engineering Skills CLI

临时运行 `npx engineering-skills@0.1.0 doctor`，或使用 `npm install -g engineering-skills` 安装 `esk` 命令。CLI 和 Agent Skills 可分别安装。

Node.js 22+。用 `esk --help` 查看命令，`esk doctor --json` 核对包名、版本和 Pele 依赖。开发时直接运行 `node bin/esk.mjs`。

- `esk spec extract spec.html [--section ID] [--json]` 读取正文，`esk spec validate spec.html` 同时检查编号、链接、覆盖范围、问题选项、图表数据和交互增强所需的文档结构。
- `esk spec enhance spec.html --output preview.html` 保留原型并注入评审控件。明确指定 `--in-place` 时才覆盖原规格。
- HTML 必须声明 `lang="zh-CN"` 或 `lang="en"`，CLI 本地化控件而不翻译正文。规格支持三种主题、单选与多行文本问答、逐项和整体意见；问题契约见 [交互规格](../../skills/to-html-spec/interactive.md)。旧单选反馈保持 schemaVersion 1，声明题型或必答属性的规格使用 schemaVersion 2。
- Markdown 规格由 `to-spec` 生成并直接阅读，不需要本 CLI；`to-html-spec` 可在澄清期间提供原型和反馈，不要求 Markdown 中间文件。
- `esk review validate report.json` 检查 v1 报告，`esk review render report.json --output review.html` 生成离线报告。
- `esk spec serve spec.html` 或 `esk review serve report.json` 在本机等待一次反馈。通过 `--no-open` 禁用自动打开，用 `--feedback FILE` 指定新路径。地址写入 stderr，提交成功时 stdout 返回 JSON。
- 发送成功后反馈表单锁定，正文和复制功能仍可用，服务保存文件、清理匹配草稿并退出。失败可修正或重试，送达不确定时先核实文件；关闭页面不算提交。正式反馈不自动修改规格或授权实施。
- `esk review compare previous.json current.json --output history.json` 比较同范围、同基线的报告。可附加 `--feedback FILE` 和 `--checks FILE`。
- `esk review publish report.json PR_URL --dry-run` 仅核对本地参数。实际发布需要明确授权和 GitHub 工具。

只打开可信的本地规格。自定义 HTML 脚本与评审控件共享权限，反馈无法证明提交者身份。切勿公开本地会话 URL。草稿仅供恢复。提交后用新路径开始下一轮。
