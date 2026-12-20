# HTML 规格与演示

## 从 Markdown 生成离线页面

普通[规格模板](../assets/spec-template.md)可以直接渲染。保留一级标题和紧随其后的修订信息段落、需求与验收编号及关联。独立行锚点须与紧邻的标题或列表项一致。需要固定章节链接时使用 `## 标题 {#slug}`。

优先用项目已有的 `esk`，本仓库可用 `node <仓库绝对路径>/packages/cli/bin/esk.mjs`。先用 `esk --help` 核对命令，不自动安装或升级。

```sh
esk spec validate spec.md
esk spec render spec.md spec.html
esk spec extract spec.html
```

控件语言按 `render --locale en` 或 `--locale zh-CN`、可选首行 `<Spec locale="en" />` 或 `<Spec locale="zh-CN" />`、默认值 `zh-CN` 的顺序选择。英文规格没有声明时传入 `--locale en`。CLI 不翻译正文。

输出路径必须尚不存在，修订后用新路径重新生成。核对来源路径、修订号、确认状态、R/AC/Q 编号、正文和链接。无法渲染时保留 Markdown，说明限制。读者通过 Codex 批注或对话反馈，页面不添加表单、同意按钮或提交服务。

## 按需添加交互

将[状态模拟片段](../assets/simulation.md)按需改写并插入相关正文附近。正文应独立说明行为和依据。无需操作时省略演示章节与代码块。

在相关文字旁放置 `esk-visual` 代码块。每块一个 JSON 对象，ID 以英文字母开头，后接字母、数字、下划线或连字符。同类型可出现多次，ID 不得重复。

```esk-visual
{"id":"save","type":"simulation","data":{"initial":"editing","states":[{"id":"editing","label":"调整中"},{"id":"saved","label":"已保存"}],"transitions":[{"from":"editing","to":"saved","event":"保存成功","explanation":"重新打开时沿用新顺序"}]}}
```

支持 `simulation`、`sequence`、`flow`、`architecture` 和 `comparisons`。图片对比使用内嵌 PNG/JPEG，标明示意图或真实截图来源。正文不执行自定义脚本，不接受任意 HTML。

## 独立操作原型

拖拽、自由编辑等需要自定义脚本时，参考[手写示例](../assets/interactive-demo-template.html)另附可离线打开的原型。只写操作、结果、重置和来源标识（Markdown 路径、修订号、相关编号），不要复制需求和验收正文。原型直接用浏览器打开，不作为完整规格传给 CLI。

在桌面和窄屏检查排版、导航、主题和链接。有演示时验证变更前后、异常路径与重置，修改规格后重新核对演示。交付时说明源文件、实际生成的页面和未验证部分。结构校验无法证明交互正确。
