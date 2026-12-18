# interactive-review 报告格式

完整说明见仓库的 [DESIGN.md 第二章](../../DESIGN.md#2-interactive-review-交互式报告)。

单独安装本 Skill 后，可参考 [v1 示例](example.json) 和[字段校验规则](scripts/validate.mjs)。生成真实报告时请使用实际审查数据和完整提交 SHA，合成示例须标记 `demo: true`。

## 报告语言

报告和反馈均只接受 `"schemaVersion": 1`。报告还必须包含 `"locale": "zh-CN"`（简体中文）或 `"locale": "en"`（英文）。用户明确指定的语言优先，否则按当前对话语言生成。Agent 负责用相应语言编写正文、图表和说明，渲染器负责界面文案。原始日志、代码、路径及反馈枚举保持原样。每份报告只包含一种界面语言，修改语言会改变报告指纹。

## 本地审查

在 Skill 目录运行 `node scripts/serve.mjs REPORT.json`，浏览器会自动打开报告。加 `--no-open` 可自行打开终端中的本机链接。服务仅监听 127.0.0.1，链接含随机会话标识，请勿公开。

编辑决策时，服务在报告旁自动保存 `REPORT.<reportId>.draft.json`。看到已保存提示后即可关闭页面。重新打开相同路径、内容未变的报告即可恢复，端口变化不影响恢复。草稿不会触发提交。发送成功后删除对应草稿，发送失败时保留草稿供重试。

点击 **发送反馈（Send feedback）** 后，服务校验反馈并写入报告旁的 `REPORT.feedback.json`，将同一份 JSON 输出到 stdout，随后退出。启动信息写入 stderr。单次请求上限为 1 MiB。已有文件不会覆盖，可用第二个参数另选路径。关闭网页不会提交或停止服务，按 Ctrl+C 可取消等待。

仅需离线文件时运行 `node scripts/render.mjs REPORT.json review.html`。离线和发布版本保留复制功能，不显示发送按钮。离线报告使用浏览器本地存储自动保存和恢复。GitHub 沙箱或存储受限时，请在关闭前复制反馈。

## 多页面编辑

同一本机服务的每个页面都记录自己读到的草稿版本。自动保存和发送反馈时，服务只接受当前版本。遇到冲突，旧页面停止保存并禁用发送。请先复制本页反馈，再刷新查看新版草稿，核对后手动合并。请勿同时为同一份报告启动多个服务。独立 HTML 的 localStorage 不提供此保护。

## 带上轮反馈复审

保留上一轮实际展示的 JSON 原文件。如果展示的是带历史的报告，就用该文件作为 `previous.json`。仅使用明确提交或由用户主动交付的反馈。先核对上轮反馈，再复验原失败路径，最后生成本轮报告。

```sh
node scripts/compare.mjs previous.json --feedback previous.feedback.json
node scripts/compare.mjs previous.json current.json with-history.json --feedback previous.feedback.json --checks checks.json
node scripts/serve.mjs with-history.json
```

第一条命令输出校验并重算批准冲突后的反馈。第二条命令的两个选项都可省略。每轮请使用新的输出路径，已有文件不会被覆盖。脚本按稳定 ID 关联决策，不会自动查找反馈文件或继承上轮批准。校验能确认数据与报告匹配，无法证明提交者身份。带历史的 JSON 和 HTML 包含上轮反馈正文及理由，分享前请检查敏感信息。

`checks.json` 由复审者根据本轮证据编写。将示例中的占位符换成上轮反馈的 `reportId` 和本轮完整提交 SHA。

```json
{
  "previousReportId": "<previous reportId>",
  "headSha": "<current headSha>",
  "findings": [
    {"findingId": "F-001", "status": "resolved", "evidence": "回执丢失后重试，两次请求沿用同一消息 ID，最终只写入一条记录。"}
  ]
}
```

| 复验结果 | 条件 |
| --- | --- |
| `resolved` | 复验确认原问题已解决，本轮问题列表中已移除该 ID |
| `still_present` | 本轮仍有该 ID，复验确认问题存在 |
| `risk_confirmed` | 上轮明确选择接受风险并填写理由，本轮核实适用条件仍成立，该问题未阻塞本轮 |

每条复验必须有证据，每个上轮 ID 最多一条。缺少复验记录时显示“未复验”。脚本检查关联关系和字段一致性，证据是否充分由复审者判断。
