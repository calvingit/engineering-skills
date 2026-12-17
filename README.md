# html-spec

两个可独立使用的 skill，把需求澄清和按规格实施分到两个会话里：

- `html-spec`：调查现状、和用户讨论，产出可离线评审的需求规格 `spec.html`，需求（`R1`）和验收项（`AC1`）都有固定编号。
- `spec-implement`：按已确认的规格制定方案、拆成切片（`S1`）实施，逐条记录验收证据。接手的人不用翻访谈记录。

## 安装

### 作为插件安装

仓库根目录就是插件目录，同时带 `.claude-plugin/marketplace.json`，可作为一个只含 `html-spec` 的市场注册。

Claude Code：

```text
/plugin marketplace add calvingit/html-spec
/plugin install html-spec@html-spec
```

Codex：

```bash
codex plugin marketplace add calvingit/html-spec
codex plugin add html-spec@html-spec
```

Devin CLI：

```bash
devin plugins install calvingit/html-spec
```

安装后两个 Skill 都带上：`html-spec` 和 `spec-implement`。

### 用 skills CLI 安装

```sh
npx skills add calvingit/html-spec                         # 按提示选择
npx skills add calvingit/html-spec --skill html-spec       # 只装其中一个
npx skills add calvingit/html-spec --skill spec-implement
```

### 手动安装

把 `skills/` 下需要的子目录复制或链接到本地 skills 目录。旧版链接到仓库根目录的，请改为链接 `skills/html-spec/`。

## 使用

```text
$html-spec 客服希望把常用的会话筛选项放在最前面。先看看现在的排序规则，再和我确认保存失败时怎么办。
$spec-implement 请按 docs/tasks/conversation-sort/spec.html 实施，完成后逐项核对验收结果。
$spec-implement 继续 docs/tasks/conversation-sort/，先核对规格变更和已有证据。
```

- 规格经用户确认、标为「已确认」后才进入实施。Markdown 等其他格式的规格也能用，需明确版本、范围和验收依据。
- 复杂改动先写 `design.md` 交用户确认；简单改动（一个入口、不新增状态或依赖、不改接口和存储）直接把计划写进 `progress.md`。
- 每个切片通过针对性检查后，代码和进度一起提交，不推送。
- 规格变了，旧证据要重新核对；真机或视觉未确认的验收项保持未勾选。

## 产出文件

默认放在 `docs/tasks/<日期>-<主题>/`：

| 文件 | 内容 | 由谁维护 |
| --- | --- | --- |
| `spec.html` | 需求、验收标准、原型、决策依据和修订记录 | `html-spec` |
| `design.md` | 技术方案、切片和依赖 | `spec-implement` |
| `progress.md` | 切片进度和逐项验收证据 | `spec-implement` |

## 仓库内容

- 插件清单：根目录的 `plugin.json` 与 `.claude-plugin/marketplace.json`；另有 Codex（`.codex-plugin/plugin.json`）、Cursor（`.cursor-plugin/plugin.json`）、Devin CLI（`.devin-plugin/plugin.json`）、GitHub Copilot（`.github/plugin/plugin.json`）、Grok Build（`.grok-plugin/plugin.json`）、Gemini CLI（`gemini-extension.json`）、Kimi Code（`kimi.plugin.json`）清单，均指向 `skills/`。
- 模板：[需求规格](skills/html-spec/assets/spec-template.html)、[技术方案](skills/spec-implement/assets/design-template.md)、[实施进度](skills/spec-implement/assets/progress-template.md)。三者出自同一个排序示例，相对链接假设它们在同一目录。
- [`extract-spec.mjs`](skills/spec-implement/scripts/extract-spec.mjs)：从 HTML 规格提取需求和验收项，检查编号、链接和截取范围；其他章节用 `--section <id>` 按需读取。需要 Node，无其他依赖。

## License

MIT
