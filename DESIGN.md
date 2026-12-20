# 一次审查，两种报告

**审查深度由变更风险决定，报告形式由阅读需求决定。** 两种报告共用审查范围、问题编号、证据和结论。

```mermaid
flowchart TD
    A["需求、变更和证据"] --> B["code-review 审查与裁决"]
    B --> C["同一份审查结果"]
    C --> D["默认 Markdown，按需配 Mermaid"]
    C --> E["同一个 code-review Skill 按需渲染"]
    E --> F["离线 HTML 与外部批注"]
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

## 2. code-review 交互式报告

[code-review](skills/code-review/SKILL.md) 在用户要求 HTML 或复杂图表有助于说明问题时，将同一份 Markdown 审查报告渲染为交互式 HTML，默认审查仍为 Markdown。Markdown 是唯一审查源，不生成中间 JSON 文件。页面使用单栏、吸顶导航和悬浮主题控件，读者通过 Codex 批注或对话提出意见。无意见不代表批准、接受风险或授权修复；这些决定保留在对话中，不作为表单状态写入报告。

```sh
esk review validate skills/code-review/assets/example.md
esk review render skills/code-review/assets/example.md review.html
```

示例提交 SHA 是占位符，检查为 `NOT RUN`。统一格式见[审查模板](skills/code-review/assets/review-template.md)和[报告契约](skills/code-review/references/interactive-report.md)。

### Markdown 报告契约

报告以 front matter 声明 `schemaVersion: 1`、`locale`、`repository`、完整 `baseSha` 和 `headSha`、`verdict` 及可选的 `demo: true`。正文始终先给结论、主要原因和审查范围，再按影响顺序列 Finding，随后按需提供待澄清事项、行为变化、验证结果、限制、代码导读和复审。空章节直接省略。

| 内容 | Markdown 约定 |
| --- | --- |
| 结论与原因 | `**审查结论：**`、`**主要原因：**`、`**审查范围：**`，结论须与 front matter 一致。 |
| 审查发现 | 每条以 `### F-001　标题` 开始，写明严重程度、是否阻塞、位置、触发条件、影响、阻塞理由、证据、反证与限制，可选建议方向。 |
| 待澄清事项与限制 | 使用普通 Markdown 段落或列表，分别解释会改变决定的未知信息和当前证据边界。 |
| 行为变化 | `### 标题` 下用变更前、变更后、可选风险说明用户可观察的变化。 |
| 验证结果 | `### 标题` 下用状态、类型、是否必需、详情和可选输出记录实际检查。只有实际观察到结果时才标记 `PASS` 或 `FAIL`。 |
| 代码导读与复审 | 按需说明关键路径；复验记录只接受 `resolved` 和 `still_present`，每项需有证据。 |

有阻塞项或必需检查未通过时，校验器拒绝 `APPROVE`。没有阻塞项时，校验器拒绝 `REQUEST CHANGES`。校验只能检查结构和内部一致性，截图、路径及检查结果是否对应所述提交仍需独立核实。合成报告标记 `demo: true` 后会被发布脚本拒绝。

### 可选图表

在相关 Finding 内放置 `esk-visual` 代码块，图表跟随该稳定 ID 显示。独立图表放在 `## 交互式演示`。HTML 直接读取同一份 Markdown，交互规格也使用相同数据和渲染能力；图表是解释模型，不能代替证据。

| 读者关心的问题 | 数据与交互 |
| --- | --- |
| 哪些依赖发生变化？ | `architecture.nodes` 每项含 `id`、`title`、`detail`、`layer`（0–3）。Pele 按层排列节点，宽图可横向滚动。用鼠标或键盘选中节点查看详情。`edges` 每项含 `from`、`to`、`label`、`change`（`added`、`removed`、`unchanged`）。连线密集时以边列表为准。 |
| 哪个条件触发重试？ | `flow.nodes` 沿用架构图节点格式。`edges` 用 `from`、`to` 指定方向，`label` 写分支条件，省略 `change`。 |
| 回执和重试谁先发生？ | `sequence.participants` 按显示顺序列出 2–8 个不重名的参与者。`messages` 按时间顺序列出 1–40 条消息，每条含不同的参与者名称 `from` 和 `to`、`label` 及可展开的 `detail`。自调用用文字说明。 |
| 当前状态允许哪些操作？ | `simulation.initial` 指定初始状态 ID，`states` 含 `id` 和 `label`，`transitions` 含 `from`、`event`、`to`、`explanation`。同一状态下每个事件只能对应一条转换。控件显示当前状态、可用事件和有限步数的轨迹，操作仅驱动模型。 |

架构图和流程图各支持 1–12 个节点和最多 24 条连接不同节点的有向边。标题宜短，解释放在 `detail` 中。长标签可能截断，全文可在节点详情、边列表、消息详情、状态控件或 SVG 标题中查看。

### 界面对比

`comparisons` 数据用 `kind` 区分示意图（`illustration`）和真实截图（`capture`）。真实截图必须记录环境和来源。两图尺寸一致时可拖动滑块对比，否则报告分开展示并提示尺寸差异。数据示例见[比较格式](skills/code-review/references/interactive-report.md#交互式演示)。

渲染器仅接受嵌入在 `esk-visual` 中的 PNG 或 JPEG 数据 URL，拒绝外部图片地址及任意 HTML/SVG 输入。每个对比组件最多 4 组图片，单张最多 280 万字符，总计最多 600 万字符。报告以明文保存内容，禁止嵌入未脱敏的客户数据、凭据或机密截图。

### 复审对比

每轮对比须指定新的 Markdown 输出文件，已有路径会被拒绝。比较时要求两份报告的仓库、基线、审查范围和 `demo` 标记完全一致。`code-review` 在当前报告的 `## 复审` 中记录复验证据，`compare` 将最多 20 轮历史摘要、Finding 变化和复验结果写回同一份 Markdown 的 `## 审查历史`。问题消失仍需复验原反例，脚本不会自动判断修复是否完成。

```sh
esk review compare previous.md current.md with-history.md
esk review render with-history.md review.html
```

### 发布

仅在用户明确授权时发布 PR Artifact。可先用 `esk review publish review.md PR_URL --dry-run` 核对参数，正式发布后核对报告和关联提交。真实 GitHub 发布及交互不能由离线测试证明。
