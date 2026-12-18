# 交互规格

只对可信的本地 HTML 启动服务。原型脚本与评审控件共享页面，可能读取或提交反馈。确认前核对用户身份、修订号及尚未解决的问题。

每个 R 和 AC 元素末尾会出现评审控件。问题使用唯一的 Q 加数字编号，每个问题放在无嵌套 section 的区块中。`data-question-type` 为 `choice` 或 `text`，`data-required` 为 `true` 或 `false`，表示是否为确认前必答。可以先提交部分答案作为反馈，但不能据此确认可供实施。

单选选项值在同一问题内唯一，建议用字母或数字，避免换行和 HTML 实体。选项正文须有可读文字。页面初始不选择任何答案。文本题由增强脚本注入多行输入框，不自己添加同名答案控件。问题正文说明期望补充的信息。

```html
<section data-question="Q1" data-question-type="choice" data-required="true">
  <p>保存失败后如何处理？</p>
  <ul>
    <li data-choice="A">恢复原顺序</li>
    <li data-choice="B">保留调整结果</li>
  </ul>
</section>
<section data-question="Q2" data-question-type="text" data-required="false">
  <p>请补充一个具体使用场景（可选）。</p>
</section>
```

没有类型和必答属性的旧问题仍按必答单选处理，反馈保持 `schemaVersion: 1` 和 `{id, choice}` 格式及原 documentId 算法。出现任一类型或必答属性时整份反馈升级为 `schemaVersion: 2`，包含 `locale`，所有答案均注明类型：单选为 `{id, type: "choice", choice}`，文本为 `{id, type: "text", text}`。使用新版模板时明确填写两种属性。升级协议后不跨 documentId 恢复旧草稿或沿用确认结果，旧文件仍保留。

确认前不能存在「需要修改」或「需要讨论」的条目，必答单选不能为空，必答文本不能只含空白。客户端提示冲突并改回仅反馈，服务端独立拒绝矛盾的确认。选填题可以留空。规格中的其他未决事项仍由 `to-spec` 检查，表单校验不代表需求已定稿。

页面通过 `<html lang="zh-CN">` 或 `<html lang="en">` 明确语言，不接受缺失或不支持的值。Agent 编写对应语言的正文、原型、题目和图表，CLI 本地化控件。每份文档只使用一种语言，改变正文或语言会改变 documentId。主题支持浅色、深色和跟随系统；偏好保存在本机，存储受限时仍能切换。自定义 HTML 的正文和原型样式也须使用模板主题变量。

可选图表集中在一个 JSON 数据块中，字符串中的小于号写成 `\u003c`。以下示例展示状态模拟。

```html
<script type="application/json" data-esk-visuals>
{"simulation":{"initial":"editing","states":[{"id":"editing","label":"编辑中"},{"id":"saved","label":"已保存"}],"transitions":[{"from":"editing","to":"saved","event":"保存成功","explanation":"再次打开时沿用新顺序"}]}}
</script>
```

还支持 flow、architecture、sequence、comparisons。反馈按 documentId 绑定正文，items 对应 R 和 AC，answers 对应 Q。outcome 为 feedback、request_changes 或 confirm。仅当用户主动发送或交付反馈才可使用。草稿与正式反馈分离，协议与版本不匹配时停止处理。

## 会话与发送

本机服务自动保存草稿，端口改变后仍可恢复同一正文的草稿。多个页面通过 revision 防止覆盖；出现冲突时先复制本页内容，再刷新核对。关闭页面不提交，用户取消时停止服务。

发送时等待草稿保存队列完成，锁定反馈表单并阻止重复点击。成功后反馈写入 `<文件名>.feedback.json`，同一 JSON 输出到 stdout，清理匹配草稿并退出服务。页面显示已发送、会话结束，保留正文、答案、主题和复制功能，不自动关闭，不修改规格，不开始实施。用户回到对话继续，Agent 经 `to-spec` 处理反馈。

明确失败时保留输入，允许修正或重试。超时或连接中断表示送达不确定，先核实文件和原进程，不直接假定发送失败。新一轮更新正文后用 `--feedback <新文件>` 启动新会话，避免覆盖旧反馈。离线页没有发送按钮，只提供草稿保存和复制反馈；剪贴板不可用时显示选中的 JSON 供手动复制。
