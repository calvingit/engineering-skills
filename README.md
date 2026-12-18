# Code Review

用 [code-review](skills/code-review/SKILL.md) 审查代码，默认输出 Markdown，必要时配 Mermaid 图。需要逐步查看状态变化、对比界面或记录反馈时，用 [interactive-review](skills/interactive-review/SKILL.md) 把同一次审查转成交互式 HTML。

## 安装

将 `skills/code-review/` 整个目录复制到 Agent 的技能目录。需要交互式报告时，再复制 `skills/interactive-review/`，并准备 Node.js 22+。本地渲染无需安装 npm 依赖。

也可以直接让 Agent 读取仓库中对应的 `SKILL.md`。旧版从仓库根目录安装的用户请改用 `skills/` 下的路径。

## 使用

> 用 code-review 审查当前分支相对 main 的变更。重点看支付回调重试能否重复入账。用 Markdown 报告，必要时用 Mermaid 时序图说明。

> 复审上次的 F1 和 F3。对比旧提交和当前提交，确认原失败路径及修复影响。

> 用 interactive-review 展示刚才的审查结果。用流程图说明重试分支，用时序图解释回执丢失，再展示已有的界面截图对比。

未提交的改动可直接用 Markdown 审查。生成真实 HTML 报告需要基线和目标提交的完整 SHA。

在仓库根目录运行以下命令，浏览器会打开虚构的消息重试示例。点击 **发送反馈（Send feedback）** 后，本机服务保存反馈并退出。按 Ctrl+C 可取消等待。

```sh
node skills/interactive-review/scripts/serve.mjs skills/interactive-review/example.json review-feedback.json
```

[两个 Skill 的设计与报告格式](DESIGN.md)
