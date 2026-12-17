# Code Review

两项独立的 Agent Skills：只读代码审查，以及面向人类的交互式审查产物。

| Skill | 职责 |
| --- | --- |
| [code-review](skills/code-review/SKILL.md) | 基于证据发现和裁决缺陷，给出一次有界审查结论 |
| [interactive-review](skills/interactive-review/SKILL.md) | 将审查、行为差异与验证证据组织成交互式 HTML，由人类裁决 |

[设计原理](DESIGN.md) · [原有云端评测](evals/README.md) · [案例](evals/cases.md) · [交互式审查使用说明](skills/interactive-review/README.md)

## 安装与使用

将 skills 下所需的整个技能目录复制到 Agent Runtime 的技能目录，或明确指示 Agent 读取对应 SKILL.md。原根目录 SKILL.md 已迁移；现有安装需更新路径。code-review 不依赖交互式技能、网络服务或评测脚本。

> 使用 code-review 审查当前分支相对 main 的变更。重点看支付回调重试能否重复入账。只审查，不修改。

> 复审上次的 F1 和 F3。对比旧提交和当前提交，确认原失败路径及修复影响。

| 结论 | 条件 |
| --- | --- |
| REQUEST CHANGES | 至少一个已确认的阻塞项 |
| INCONCLUSIVE | 没有确认的阻塞项，但缺失信息足以改变决定 |
| APPROVE | 没有上述障碍，允许保留非阻塞意见 |

结论仅覆盖已审查范围，不授予合并或发布权限。

## 交互式报告

```sh
node skills/interactive-review/render.mjs skills/interactive-review/example.json review.html
```

在浏览器打开 review.html。示例为虚构的消息重试变更；人类可以查看行为差异、架构依赖图、交互式状态机、证据和 Finding，生成独立反馈 JSON。新版支持截图对比、提交固定的源码链接、历史报告比较和绑定报告指纹的反馈恢复。GitHub PR Artifacts 发布脚本需要经授权的 GitHub CLI；尚未进行真实平台验证。不会自动提交 GitHub review 或修改代码。详见 [Interactive Review 使用说明](skills/interactive-review/README.md)。
