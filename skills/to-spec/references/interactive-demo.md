# 演示格式

交付单栏、离线可用的 HTML。正文与图表使用用户指定语言，未指定时跟随对话。CLI 支持 `zh-CN` 和 `en`，只本地化控件。优先用项目已有的 `esk`，本仓库可用 `node <仓库绝对路径>/packages/cli/bin/esk.mjs`。先用 `esk --help` 核对命令，不自动安装或升级。

在 `main` 内用二级标题组织章节，先写「概览」。仅复杂 UI/UX 改动按需添加「UI/UX 演示」，简单改动省略整节和对应脚本。CLI 按实际二级标题生成水平吸顶导航，并在右下角固定一个主题切换按钮，无需手写导航或主题控件。

## 直接试用界面

[HTML 示例](../assets/interactive-demo-template.html)展示筛选栏。原型只需实现与需求有关的操作、结果和重置。把样式、脚本和演示数据放在文件内。用普通 DOM 文本展示需求和验收项，便于选择、引用和批注。

- `<html lang="zh-CN">` 或 `<html lang="en">` 指定语言，页头 `.meta` 写明日期、修订号和确认状态。
- 需求与验收项各用完整元素包裹，元素 `id` 与正文编号一致。验收项用 `href="#R1"` 等链接到需求。章节按需添加稳定 ID。
- `esk spec validate spec.html` 检查结构。运行 `esk spec enhance spec.html --output preview.html`。只修改手写部分，明确要更新原文件时才用 `--in-place`。没有 CLI 时可直接打开自包含原型，说明未运行自动检查。

## 在 Markdown 中插入图表

按[交互式 Markdown 示例](../assets/interactive-spec-template.md)编写。首行用 `<Spec locale="zh-CN" />` 或 `<Spec locale="en" />`，在一级标题后的第一段写修订信息。使用 `### R1 标题`、`- AC1 · [R1](#R1) 验收内容` 和 `### Q1 待确认问题`。原有独立行锚点可保留，编号须与紧邻的标题或列表项一致。可按 `## 标题 {#slug}` 指定章节 ID。

在相关文字旁放置 `esk-visual` 代码块。每块一个 JSON 对象，ID 以英文字母开头，后接字母、数字、下划线或连字符。同类型可出现多次，ID 不得重复。

```esk-visual
{"id":"save","type":"simulation","data":{"initial":"editing","states":[{"id":"editing","label":"调整中"},{"id":"saved","label":"已保存"}],"transitions":[{"from":"editing","to":"saved","event":"保存成功","explanation":"重新打开时沿用新顺序"}]}}
```

支持 `simulation`、`sequence`、`flow`、`architecture` 和 `comparisons`。图片对比使用内嵌 PNG/JPEG，标明示意图或真实截图来源。正文不执行自定义脚本，不接受任意 HTML。手写 HTML 也可沿用 `<script type="application/json" data-esk-visuals>` 中按类型组织的图表数据，字符串中的小于号写为 `\u003c`。

运行 `esk spec validate spec.md` 和 `esk spec render spec.md spec.html`。输出路径必须尚不存在。修订源文档后重新生成。用 `esk spec extract FILE [--section ID]` 核对正文和关联。结构校验无法证明演示正确。
