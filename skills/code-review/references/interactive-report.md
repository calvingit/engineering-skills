# 交互式审查报告契约

`code-review` 的 HTML 输出直接读取同一份 Markdown 审查报告。Markdown 是唯一审查源，所有命令只接受 `.md` 输入。参考[可运行示例](../assets/example.md)和[审查模板](../assets/review-template.md)。

先用 `esk --help` 核对命令。使用已核实的 `esk`，在本仓库也可用 `node <仓库绝对路径>/packages/cli/bin/esk.mjs`，不自动安装或升级。对话中已有同范围审查时，按模板整理成 Markdown，保留完整 base 和 head SHA。控件、标题和字段支持中文和英文，其他语言先确认。保留标识符、路径和证据，排除敏感日志与凭据。

```sh
esk review validate review.md
esk review render review.md review.html
```

渲染器输出单栏、自包含 HTML。渲染后核对结论、范围、问题顺序、位置、阻塞理由、证据与限制。修订后从 Markdown 重新生成。渲染不可用时交付 Markdown 并说明限制。读者通过 Codex 批注或对话提出意见，处理前核对版本、范围和 Finding ID。没有意见不代表批准、接受风险或授权修复，报告也不保存人工处置状态。

## Front matter

报告以 YAML 风格的开头字段开始，字符串可用双引号包围：

```yaml
---
schemaVersion: 1
locale: zh-CN
repository: owner/repo
baseSha: "<40 位小写十六进制>"
headSha: "<40 位小写十六进制>"
verdict: REQUEST CHANGES
demo: true
---
```

- `schemaVersion` 为 `1`，`locale` 为 `zh-CN` 或 `en`。
- `repository` 使用 `owner/repo`，`baseSha` 与 `headSha` 为完整提交 ID。
- `verdict` 为 `APPROVE`、`REQUEST CHANGES` 或 `INCONCLUSIVE`，并与正文首段一致。
- `demo` 可省略，合成示例必须设为 `true`。真实报告不要嵌入凭据、敏感日志或未脱敏截图。

## 统一正文

标题 `# ...` 后先写三个段落，Markdown 与 HTML 使用相同顺序和含义：

```md
**审查结论：** REQUEST CHANGES

**主要原因：** ...

**审查范围：** ...
```

章节顺序为：

```text
审查发现 → 待澄清事项 → 行为变化 → 验证结果 → 限制 → 代码导读 → 复审 → 审查历史
```

按需填写，没有内容的章节直接省略。中文与英文模板标签均可识别，默认以模板的对应语言撰写。

### 审查发现

每条 Finding 以稳定 ID 开头，并按影响排列：

```md
### F-001　回执丢失后，手动重试会重复投递

- **严重程度：** high
- **阻塞：** true
- **位置：** `lib/messages/repository.dart:49–61`
- **触发条件：** 服务端已经保存 A，但回执丢失，用户再次点击发送。
- **影响：** 新编号 B 被再次保存，收件人看到两条消息。
- **阻塞理由：** 正常的重试操作会导致用户可见的重复消息。
- **证据：** 重试只传回正文，并重新分配编号。
- **反证与限制：** 若服务端支持跨编号去重，该结论需要重新评估。
- **建议方向：** 重试沿用原编号，并补充回执丢失测试。
```

- 严重程度：`critical`、`high`、`medium`、`low`。
- 阻塞：`true` 或 `false`。阻塞问题必须提供阻塞理由。
- 证据、反证与限制、触发条件、影响和位置均为必填。建议方向可选。
- 字段值可使用行内 Markdown，例如代码、强调和链接。不要写原始 HTML。

### 可选章节

行为变化与代码导读采用 `### 标题` 分项：变化支持 `变更前`、`变更后`、`风险`，导读支持 `位置`、`说明`。待澄清事项与限制使用普通 Markdown 段落或列表。

验证结果每项使用 `### 标题` 与 `状态`、`类型`、`必需`、`详情`、可选 `输出`。状态为 `PASS`、`FAIL`、`NOT RUN` 或 `INCONCLUSIVE`。只有实际观察到结果时才能标记 `PASS` 或 `FAIL`。

## 交互式演示

在需要解释的 Finding 内放置 `esk-demo` 代码块，它会跟随该问题显示；独立的演示可放在 `## 交互式演示`（可选 `finding=F-001` 关联到具体 Finding）。支持内联 HTML 片段/完整文档，或通过 `src=./demos/xxx.html` 引用同目录下的独立 HTML 文件（渲染时内联到输出页面）：

````md
```esk-demo id=retry title="回执丢失后重试对比" height=300
<style>/* 直接复用宿主主题变量 var(--bg), var(--panel), var(--fg), var(--line), var(--accent), var(--bad), var(--ok) */</style>
<div>...</div>
<script>/* 自动播放动图、微交互沙箱或并排对比 */</script>
```
````

- **属性**：`id` 必填且在同一报告内唯一（字母开头，仅含字母/数字/`_`/`-`）；`title` 可选；`height` 可选（初始高度 `120–2400`，挂载后自动随内容撑开）；`finding` 可选；`src` 可选（相对 `.html`/`.htm` 路径，不能越出源目录，且块体必须为空）。
- **沙箱与离线隔离**：每个 `esk-demo` 会被渲染进 `<iframe sandbox="allow-scripts" srcdoc="...">` 并注入严格离线 CSP（禁止一切网络请求、禁止访问宿主 DOM 与存储）。宿主通过 `postMessage` 自动同步浅/深主题（写入 `data-theme` 并派发 `esk-theme` 事件）与自适应高度。单块不超过 2 MB，整份报告不超过 6 MB。
- **体验基线**：
  - 优先**默认自动播放**（带暂停/重播控制），让读者一眼看懂缺陷，而非强迫逐个点按钮；
  - 缺陷与重构类优先**左右/上下并排对比**（当前实现 vs 修复方案）；
  - 按问题形态自由选择媒介（动画 SVG 时序/竞态、微交互 UI 沙箱、参数实验、带来源标注的内嵌截图对比），不被固定图表类型限制；
  - 响应浅/深主题，在窄屏下不横向溢出；复杂演示生成后用浏览器检查排版与控制台无报错。
- 交互演示只帮助解释结论，不能替代执行证据；使用真实截图时必须明确标注环境与来源，并确保已脱敏。

## 复审

`code-review` 在复验原失败路径后，可在当前 Markdown 的 `## 复审` 中记录结果：

```md
## 复审

### F-001

- **状态：** resolved
- **证据：** 回执丢失后重试沿用首次编号，服务端只保存一条记录。
```

状态只接受 `resolved` 与 `still_present`。每条复验必须有证据，缺少记录显示未复验。上轮问题消失本身不能证明已经解决。

保留上一轮和本轮的 Markdown 复审源，然后生成带历史的同一份 Markdown：

```sh
esk review compare previous.md current.md with-history.md
esk review render with-history.md review.html
```

比较要求仓库、基线、范围和 `demo` 标记一致，输出为新文件。生成的 `## 审查历史` 包含轮次、Finding 变化和复验结果，可继续作为下一轮的上一轮报告。风险意向和用户明确决定保留在对话中，不写入报告状态。

## 发布

只有用户明确授权后才能发布到 PR。先核对 GitHub PR Artifacts 最新文档、已登录的 `gh` 与官方扩展。离线测试不能证明线上兼容。可用 `esk review publish review.md PR_URL --dry-run` 核对本地参数，正式发布后核对页面和关联提交。合成示例不能发布。
