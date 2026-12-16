# html-spec

这个仓库提供两个可独立使用的 skill：先用 `html-spec` 和用户一起明确需求，再开一个会话，用 `spec-implement` 按已确认的规格开发和验收，接手的人无需翻阅访谈记录。

## 安装

按需安装其中一个：`npx skills add calvingit/html-spec --skill html-spec` 或 `npx skills add calvingit/html-spec --skill spec-implement`；两个都要时省略 `--skill`，按提示选择。已在本地克隆仓库时，把 `skills/` 下需要的子目录复制到本地 skills 目录也可以。

旧版若通过符号链接指向仓库根目录，请将链接目标改为 `skills/html-spec/`。新版的两个入口分别位于 `skills/html-spec/SKILL.md` 和 `skills/spec-implement/SKILL.md`。

## 会话一 · 明确需求

> $html-spec 客服希望把常用的会话筛选项放在最前面。先看看现在的排序规则，再和我确认保存失败时怎么办。

`html-spec` 会调查现状，和用户讨论影响结果的选择。交互难以用文字说清时，可以在规格草稿里放一个可操作的原型，请用户试用。用户确认后，将规格标为「已确认」并给出路径和修订号。

这个会话只维护 `spec.html`，该文件可离线打开，包含需求、业务约束和验收标准。每条需求（如 `R1`）和每条验收项（如 `AC1`）都有独立编号，验收项链接到对应需求。

## 会话二 · 按规格实施

> $spec-implement 请按 docs/tasks/conversation-sort/spec.html 实施，完成后逐项核对验收结果。

`spec-implement` 会先核对规格和代码，制定技术方案并交用户确认，再把工作拆成可独立验证的任务，每个任务称为一个切片。切片用 `S1` 等编号，直接引用验收项。重新拆分切片时，验收编号保持不变。每个切片完成并通过针对性检查后，代码和进度会一起提交，但不会推送。读取 HTML 规格时，它用自带的 `scripts/extract-spec.mjs`（需要 Node）只提取需求和验收项，原型等章节按需再读。

| 文件 | 内容 | 何时更新 |
| --- | --- | --- |
| `spec.html` | 需求、业务约束、验收标准和决策依据 | 用户确认或修订需求时 |
| `design.md` | 技术方案、切片和依赖 | 制定或调整方案时 |
| `progress.md` | 开发进度和逐项验收证据 | 实施、验证或复查时 |

只涉及一个入口、不新增状态或依赖注册、不改接口和存储的简单变更，可以把计划写入 `progress.md`，省去 `design.md`。已有 Markdown 等格式的规格也能直接使用，只需明确版本、范围和验收依据。

## 换会话继续

> $spec-implement 继续 docs/tasks/conversation-sort/，先核对规格变更和已有证据。

如果新规格改变了验收条件，先检查旧证据是否仍然有效。代码已经完成、真机体验尚未确认时，进度中应保留未勾选的验收项。

仓库内的[需求规格模板](skills/html-spec/assets/spec-template.html)、[技术方案模板](skills/spec-implement/assets/design-template.md)和[实施进度模板](skills/spec-implement/assets/progress-template.md)出自同一个排序示例。模板中的相对链接假设使用时三个文件位于同一目录；换成其他规格时，按实际文件名和章节位置调整链接。

## License

MIT
