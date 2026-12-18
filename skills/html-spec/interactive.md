# 交互规格

只对可信的本地 HTML 启动服务。原型脚本与评审控件共享页面，可能读取或提交反馈。确认前核对用户身份、修订号及尚未解决的问题。

每个 R 和 AC 元素末尾会出现评审控件。问题使用唯一的 Q 加数字编号，每个问题放在无嵌套 section 的区块中。选项值在同一问题内唯一，建议用字母或数字，避免换行和 HTML 实体。选项正文须有可读文字。页面初始不选择任何答案。

```html
<section data-question="Q1">
  <p>保存失败后如何处理？</p>
  <ul>
    <li data-choice="A">恢复原顺序</li>
    <li data-choice="B">保留调整结果</li>
  </ul>
</section>
```

含问题的旧规格请重新增强。旧版可能自动选择数字选项或记录错位答案，因此新版保留旧草稿文件，但不自动恢复旧版问题草稿或沿用确认结果。

可选图表集中在一个 JSON 数据块中，字符串中的小于号写成 `\u003c`。以下示例展示状态模拟。

```html
<script type="application/json" data-esk-visuals>
{"simulation":{"initial":"editing","states":[{"id":"editing","label":"编辑中"},{"id":"saved","label":"已保存"}],"transitions":[{"from":"editing","to":"saved","event":"保存成功","explanation":"再次打开时沿用新顺序"}]}}
</script>
```

还支持 flow、architecture、sequence、comparisons。反馈按 documentId 绑定正文，items 对应 R 和 AC，answers 对应 Q。outcome 为 feedback、request_changes 或 confirm。仅当用户主动发送或交付反馈才可使用。新一轮用 `--feedback <新文件>` 避免覆盖旧反馈。
