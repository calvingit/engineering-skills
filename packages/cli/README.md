# Engineering Skills CLI

临时运行 `npx engineering-skills@0.2.1 doctor`，或使用 `npm install -g engineering-skills` 安装 `esk` 命令。CLI 和 Agent Skills 可分别安装。

Node.js 22+。用 `esk --help` 查看命令，`esk doctor --json` 核对包名、版本和 Pele 依赖。开发时直接运行 `node bin/esk.mjs`。

- `esk spec extract spec.html [--section ID] [--json]` 提取标题、元信息、需求、验收项或指定章节。
- `esk spec validate spec.html` 检查语言（zh-CN 或 en）、标题、元信息、编号、锚点、双向关联与验收覆盖。
- [HTML 规格](../../skills/to-html-spec/SKILL.md)直接离线阅读，澄清和确认在对话中完成。Markdown 规格可直接阅读。
- `esk review validate report.json` 检查 v1 报告，`esk review render report.json --output review.html` 生成离线报告。
- `esk review serve report.json` 在本机等待一次反馈。通过 `--no-open` 禁用自动打开，用 `--feedback FILE` 指定新路径。地址写入 stderr，提交成功时 stdout 返回 JSON。
- 发送成功后反馈表单锁定，正文和复制功能仍可用，服务保存文件、清理匹配草稿并退出。失败可修正或重试，送达不确定时先核实文件；关闭页面不算提交。正式反馈不自动批准审查或合并变更。
- `esk review compare previous.json current.json --output history.json` 比较同范围、同基线的报告。可附加 `--feedback FILE` 和 `--checks FILE`。
- `esk review publish report.json PR_URL --dry-run` 仅核对本地参数。实际发布需要明确授权和 GitHub 工具。

只打开可信的本地审查报告。切勿公开本地会话 URL。草稿仅供恢复。提交后用新路径开始下一轮。
