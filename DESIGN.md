# 一次审查，两种报告

**审查深度由变更风险决定，报告形式由阅读需求决定。** 两个 Skill 共用审查范围、问题编号、证据和结论。

```mermaid
flowchart TD
    A["需求、变更和证据"] --> B["code-review 审查与裁决"]
    B --> C["同一份审查结果"]
    C --> D["默认 Markdown，按需配 Mermaid"]
    C --> E["按需交给 interactive-review"]
    E --> F["交互式 HTML 和独立反馈草稿"]
```

## 1. code-review 代码审查

[code-review](skills/code-review/SKILL.md) 统一判断需求是否满足、行为是否回归、工程风险是否可接受。它从用户路径和实现路径两边取证。例如消息重试既要看用户能否识别失败并恢复，也要检查重试是否沿用原消息 ID、服务端如何去重。即使变更只有一行，涉及不可逆写入也需要深入追踪。

默认直接用 Markdown 回答。能用一句话说清的改动无需配图。分支多时用 Mermaid 流程图，跨组件调用看时序图，状态切换看状态图，模块依赖看架构图。图旁写清关键结论和证据边界。

### 从怀疑到结论

当审查者说“这段异步代码可能有竞态”，先找两个允许重叠的入口，以及一个会让旧结果覆盖新结果的执行顺序。若调用方始终串行，候选问题就被推翻。若调用确实能重叠，还要检查结果提交处有没有版本校验。组件仍存活只能证明允许更新 UI，不能证明结果仍属于当前请求。

1. 固定比较基线和行为约束。变更审查需要归因，显式的存量审计可以报告已有问题。
2. 用一个具体输入、事件顺序或契约冲突描述后果。追踪调用方和测试实际断言，主动找反证。模型重复同一判断不会增加运行证据。
3. 无法证实的疑点只有在会改变验收决定时才构成关键缺口。说明需要补哪条信息，以及不同答案会如何改变结论。
4. 影响程度和阻塞性分别判断。错误再小也可能违反强制条件，已有明确批准的取舍要结合授权范围处理。已确认阻塞优先于待澄清事项。
5. 完成相关路径和候选问题的判断后结束本次审查。已知缺陷、缺少证据、允许通过是三种不同结果。

| 结论 | 条件 |
| --- | --- |
| REQUEST CHANGES | 至少一个已确认的阻塞项 |
| INCONCLUSIVE | 没有确认的阻塞项，但缺失信息足以改变决定 |
| APPROVE | 没有上述障碍，允许保留非阻塞意见 |

结论仅覆盖已审查范围，不授予合并或发布权限。

### 如何复审

保留上一版、问题编号、反例、裁决依据及适用条件。复审时先重走原反例，再看变更影响到的调用方。例如把写入改为排队后，原竞态可能已消失，但还要看队列失败后是否能继续消费。相同意见若没有新依据，不重新打开。新入口绕过队列则足以重开。缺少上次版本时，明确无法证明旧问题已解决。

外部循环可以按版本、未解决问题和证据识别重复状态。预算耗尽应暂停自动修复。Skill 没有跨会话存储，也不能强制外部 Agent 停止。

### 依据及局限

- [Google 的代码审查规范](https://google.github.io/eng-practices/review/reviewer/standard.html)为区分必要修改和可选建议提供工程参考。
- [需求符合性判断中的过度纠正](https://arxiv.org/abs/2603.00539)讨论正确实现被错误拒绝的风险。这里把提出修复方案设为可选，具体收益仍需对照实验。
- [自我纠错综述](https://aclanthology.org/2024.tacl-1.78/)讨论反馈来源。测试也可能不完整，应说明断言覆盖了什么。
- [消息去重实验](https://review.zhangwen.site/)展示固定策略可能停止却错误放行。它是确定性实验，不能推断此 Skill 的准确率。

逻辑上分开发现与证伪仍可能留下共同盲点。真实 PR 还需要看跨文件取证能力、依赖行为和测试可信度。短案例评测只能检查部分决策规则。

[历史云端评测](evals/README.md) · [评测案例](evals/cases.md)

## 2. interactive-review 交互式报告

[interactive-review](skills/interactive-review/SKILL.md) 在用户要求交互式报告时启用。以消息重试为例，读者可以沿着超时分支查看重试步骤，逐次触发状态转换，再对照两版截图检查失败提示。图表只解释审查结果，不能证明程序实际走过这些路径。

### 从审查结果生成报告

先核对仓库、基线提交、目标提交和审查范围。四项一致时直接复用已有结果，包括 Markdown 答复。没有匹配结果时，先用 `code-review` 审查一次。若证据与结论冲突，交回 `code-review` 复核。未提交的改动先保留 Markdown 结果，等有了对应提交再生成 HTML。

Agent 将审查结果整理成 JSON。基础审查无需生成 JSON，渲染器也只读取 JSON，无需中间 Markdown 文件。已有 Mermaid 图需要转换为结构化数据，保留分支条件、方向和先后顺序。无法准确表达的细节用文字补充。

默认使用 Node.js 22+ 启动[一次性本机服务](skills/interactive-review/README.md#本地审查)，自动打开报告并等待反馈。在仓库根目录也可用以下命令生成离线示例。

```sh
node skills/interactive-review/scripts/render.mjs skills/interactive-review/example.json review.html
```

用浏览器打开 `review.html`。[示例数据](skills/interactive-review/example.json)中的提交 SHA 是占位符，所有检查均为 `NOT RUN`。文末的 `--demo-dir` 命令可生成带截图和历史记录的完整示例。

渲染器将校验后的数据、脚本、样式和 Pele 1.13.0（[MIT 许可](skills/interactive-review/scripts/vendor/pele/LICENSE)）及其完整许可声明打包为单个 HTML 文件，无需安装 npm 依赖，也不会自动发起网络请求。报告只显示有数据的章节，深色模式跟随系统。读者主动打开源码链接时才访问 GitHub。

### 报告数据格式

只接受第 1 版报告。Agent 按用户指定的语言或当前对话语言撰写报告，渲染器按 `locale` 生成同语言界面。以下顶层字段均为必填项。

| 内容 | 字段与填写要求 |
| --- | --- |
| 版本与来源 | `schemaVersion` 为 1，`locale` 为 `zh-CN` 或 `en`，`repository` 为 `owner/repo`，`baseSha` 和 `headSha` 均为 40 位小写十六进制提交 ID。 |
| 范围与结论 | `title`、`scope`、`verdict` 和 `summary`。沿用第一章的三种结论，在摘要中说明理由、关键证据缺口及其对决定的影响。 |
| 行为变化 | `changes` 数组。每项用 `title`、`before`、`after`、`risk` 说明改动前后的行为和风险。 |
| 代码导览 | `tour` 数组。每项含 `title`、`location`、`explanation`，可附 `source`。 |
| 已确认问题 | `findings` 数组。每项含稳定且唯一的 `id`、`title`、`severity`（`critical`、`high`、`medium`、`low`）、布尔值 `blocking`、`location`、`impact`、`evidence`、`counterevidence`，可附 `source`。保留触发条件、后果、阻塞理由和反证。 |
| 验证记录 | `evidence` 数组。每项含 `title`、`type`、`status`、布尔值 `required` 和 `details`。记录命令、环境、提交和验证缺口，可附脱敏后的文本 `output`。仅在观察到结果时标记 `PASS` 或 `FAIL`，其余使用 `NOT RUN` 或 `INCONCLUSIVE`。 |

`source` 用 `revision` 指定 `base` 或 `head`，用仓库相对路径 `path`、起始行 `start` 和可选结束行 `end` 定位源码。生成报告前应在对应提交中核对路径和行号。

有阻塞项或必需检查未通过时，校验器拒绝 `APPROVE`。没有阻塞项时，校验器拒绝 `REQUEST CHANGES`。校验只能检查结构和内部一致性，截图、路径及检查结果是否对应所述提交仍需独立核实。合成报告须设置可选布尔字段 `demo: true`，此时报告隐藏源码链接，发布脚本也会拒绝发布。

### 可选图表

| 读者关心的问题 | 数据与交互 |
| --- | --- |
| 哪些依赖发生变化？ | `architecture.nodes` 每项含 `id`、`title`、`detail`、`layer`（0–3）。Pele 按层排列节点，宽图可横向滚动。用鼠标或键盘选中节点查看详情。`edges` 每项含 `from`、`to`、`label`、`change`（`added`、`removed`、`unchanged`）。连线密集时以边列表为准。 |
| 哪个条件触发重试？ | `flow.nodes` 沿用架构图节点格式。`edges` 用 `from`、`to` 指定方向，`label` 写分支条件，省略 `change`。 |
| 回执和重试谁先发生？ | `sequence.participants` 按显示顺序列出 2–8 个不重名的参与者。`messages` 按时间顺序列出 1–40 条消息，每条含不同的参与者名称 `from` 和 `to`、`label` 及可展开的 `detail`。自调用用文字说明。 |
| 当前状态允许哪些操作？ | `simulation.initial` 指定初始状态 ID，`states` 含 `id` 和 `label`，`transitions` 含 `from`、`event`、`to`、`explanation`。同一状态下每个事件只能对应一条转换。控件显示当前状态、可用事件和有限步数的轨迹，操作仅驱动模型。 |

架构图和流程图各支持 1–12 个节点和最多 24 条连接不同节点的有向边。标题宜短，解释放在 `detail` 中。长标签可能截断，全文可在节点详情、边列表、消息详情、状态控件或 SVG 标题中查看。

### 界面对比

可选的 `comparisons` 数组用 `kind` 区分示意图（`illustration`）和真实截图（`capture`）。真实截图必须记录环境和来源。两图尺寸一致时可拖动滑块对比，否则报告分开展示并提示尺寸差异。以下示例中的占位符需替换为脱敏后的实际数据。

```json
{
  "title": "改版前后的消息输入框",
  "kind": "capture",
  "details": "两版使用相同的测试账号、屏幕尺寸和缩放比例。",
  "environment": "Chromium, 1280x720, device scale 1",
  "provenance": "分别从基线和目标提交截图，命令和截图日志见验证记录。",
  "before": "data:image/png;base64,REPLACE_WITH_CAPTURE",
  "after": "data:image/png;base64,REPLACE_WITH_CAPTURE"
}
```

渲染器仅接受 PNG 或 JPEG 数据 URL，拒绝外部图片地址及任意 HTML/SVG 输入。每份报告最多 4 组图片，单张最多 280 万字符，总计最多 600 万字符。这些限制来自本地渲染器，GitHub 的限制尚未确认。报告以明文保存内容，禁止嵌入未脱敏的客户数据、凭据或机密截图。

### 复审对比

```sh
node skills/interactive-review/scripts/compare.mjs previous.json current.json with-history.json
node skills/interactive-review/scripts/serve.mjs with-history.json
```

每轮对比须指定新的输出文件，已有路径会被拒绝。比较时要求两份报告的仓库、基线、审查范围和 `demo` 标记完全一致。变基或范围变更后应重新建立比较基准。`compare.mjs` 在 `history` 中保留最多 20 轮历史摘要，并按稳定 ID 标记本轮新增、变化、未变化和本轮未报告的问题。问题消失仍需复验原反例，脚本不会自动判断修复是否完成。

### 保存与恢复人工反馈

问题处理决定、理由和总体建议会随编辑自动保存。保存草稿不会触发修复、提交 GitHub 审查或合并 PR。

- 本机服务按报告指纹将草稿保存到报告同目录。重新打开原报告时自动恢复。点击 **发送反馈** 后，服务校验反馈、重算批准冲突，写入正式反馈文件后清除对应草稿，输出结果并退出。
- 独立 HTML 在浏览器允许时使用 localStorage 保存草稿。GitHub 沙箱或存储受限时，关闭前请点击 **复制反馈**。剪贴板写入受限时，页面会选中文本，按 ⌘C 或 Ctrl+C 即可复制。
- 反馈 v1 绑定仓库、基线和目标 SHA，以及原始报告 JSON 字节的 SHA-256。请保留原始文件。

恢复时会校验所有问题 ID，重新计算批准意见与审查结果之间的冲突。Agent 应将反馈视为待核实的输入，不能据此推定已获合并授权。

同一本机服务通过 `If-Match` 核对自动保存与正式发送所依据的草稿版本。每次成功保存后版本递增，旧页面收到 HTTP 412 并保留内容供复制。保护范围限于单个服务进程。

复审可显式传入 `--feedback` 和 `--checks`，分别记录上轮人工决定与本轮复验证据。两者只用于展示和核对，不修改本轮裁决。详见[多页面编辑与复审格式](skills/interactive-review/README.md#带上轮反馈复审)。

### 发布到 GitHub PR Artifacts（公开预览）

仅在用户明确要求时发布。先查阅 GitHub 的[发布指南](https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/adding-artifacts-to-a-pull-request)和[参数说明](https://docs.github.com/en/pull-requests/reference/pull-request-artifacts)，确认账号已启用预览、已登录 `gh` 且有 PR 写权限。不要把私密证据发布到公开 PR。

```sh
gh extension install github/gh-pr-artifact
node skills/interactive-review/scripts/publish.mjs report.json https://github.com/OWNER/REPO/pull/123 --dry-run
node skills/interactive-review/scripts/publish.mjs report.json https://github.com/OWNER/REPO/pull/123
```

`--dry-run` 只校验本地数据并打印计划。正式发布时，脚本通过 `gh pr view` 核对仓库和 PR 最新提交，从指定报告渲染 HTML，再调用 `gh pr-artifact publish`，使用名称 `interactive-review` 并显式指定 `--commit`。同一发布者再次使用同名会更新已有产物。

GitHub 以片段形式插入 HTML，内联脚本无法直接执行。发布脚本将独立文档转义后放入 iframe 的 `srcdoc`，沙箱仅允许执行脚本。本地 HTML 保持独立。发布后需在 GitHub 核对实际展示和关联提交。PR 后续有新提交时，已有报告仍对应旧提交。

### 离线测试与完整示例

测试需要 Python 3、Python Playwright、Node.js 22+ 和 Chromium。Linux 默认浏览器路径为 `/usr/bin/chromium`，可用 `CHROMIUM_PATH` 覆盖。在仓库根目录运行第二条命令还会导出完整示例和截图。

```sh
python skills/interactive-review/scripts/test.py
python skills/interactive-review/scripts/test.py --demo-dir /tmp/review-demo
```

反馈测试通过本机回环地址验证一次性提交。离线测试通过 `set_content` 加载渲染器生成的 HTML，避开测试环境的本地文件导航限制。Chromium 对模拟界面实际截图。测试覆盖图表键盘导航、时序消息展开、状态转换与重置、截图滑块、复审对比、草稿自动保存与恢复、过期及重复数据拒绝、源码链接、恶意标签与脚本注入、无效输入、移动布局和深色模式。

测试还模拟片段插入和仅设置 `allow-scripts`、无同源权限的 iframe，检查章节导航、草稿保留、反馈和源码地址的文本选择。模拟的 `gh` 用于检查发布参数和拒绝过期提交。已有记录显示，2026-12-18 使用 Chrome 和 Node.js 26.14.0 离线测试了 Pele 集成。真实 GitHub PR Artifacts 发布和交互仍未验证。
