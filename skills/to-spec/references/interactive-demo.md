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

## 按需添加交互演示

需要对比行为变化、展示时序动画或提供微交互沙箱时，在相关正文附近放置 `esk-demo` 代码块。正文应独立说明行为和依据；无需交互时省略演示章节与代码块。参考[内嵌交互示例](../assets/simulation.md)。

````md
```esk-demo id=save-order title="调整筛选项顺序与保存结果" height=210
<style>/* 可直接复用宿主主题变量 var(--bg), var(--panel), var(--fg), var(--line), var(--accent), var(--bad), var(--ok) */</style>
<div>...</div>
<script>/* 自由编写动画 SVG、交互控件或状态对比 */</script>
```
````

- **属性**：`id` 必填且在同一规格中唯一（英文字母开头，后接字母、数字、`_` 或 `-`）；`title` 可选；`height` 可选（`120–2400`，加载后自动随内容调整高度）；`src` 可选（引用同目录下的相对 `.html`/`.htm` 文件，渲染时内联，块体须为空）。
- **沙箱与离线隔离**：每个 `esk-demo` 渲染在 `<iframe sandbox="allow-scripts" srcdoc="...">` 中，并由严格离线 CSP 阻止一切外部请求与宿主访问。宿主自动同步浅/深主题（`data-theme` 与 `esk-theme` 事件）和高度。Markdown 正文仍禁止原始 HTML 与任意外部图片。
- **体验基线**：
  - 流程与状态变化优先**默认自动播放**（附暂停/重播），操作型需求优先做成**可直接操作的微交互沙箱**；
  - 变更对比优先**并排展示**变更前与变更后；
  - 保持离线零外链、响应浅/深主题，并在桌面与窄屏下用浏览器验证排版、交互与无脚本报错。

## 独立操作原型

需要整页独立打开的复杂原型时，仍可参考[手写示例](../assets/interactive-demo-template.html)另附可离线打开的 HTML 原型。只写操作、结果、重置和来源标识（Markdown 路径、修订号、相关编号），不要复制需求和验收正文。原型直接用浏览器打开，不作为完整规格传给 CLI。

在桌面和窄屏检查排版、导航、主题和链接。有演示时验证变更前后、异常路径与重置，修改规格后重新核对演示。交付时说明源文件、实际生成的页面和未验证部分。结构校验无法证明交互正确。
