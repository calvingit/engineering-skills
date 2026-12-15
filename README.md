# html-spec

手动触发的规划 skill。通过深度访谈生成一份自包含的中文 HTML 活文档，涵盖规格、设计方案和计划切片，作为功能或项目的单一事实来源。

## 功能

- 深度访谈澄清需求（grilling）：决策尽量自查解决，能从现有代码和资料中查清的不询问用户
- 生成详细规格、设计方案和计划切片
- 设计方案可附简单的可点击原型，用于对照当前方案与改动后方案或备选方案
- 模板只作参考，章节、交互和样式可按需调整
- 切片状态、验收标准、进度可在 HTML 内直接修改，用 agent 的 Browser 工具打开即可标注和更新
- 切片格式：ID / 标题 / 完成后状态 / 验收标准 / 依赖 / 状态 / 备注
- Linear 风格的简洁朴素样式，亮色主题、高对比

## 使用

```bash
npx skills add calvingit/html-spec
```

或手动将 `SKILL.md` 和 `references/` 复制到本地 skills 目录。

调用：`/html-spec`

## 目录结构

```
html-spec/
├── SKILL.md
└── references/
    └── spec-template.html
```

## 设计原则

- 将 cstack 的 grilling → to-spec → design solution → plan slices 整合为一条流程
- 单一 HTML 文件作为活文档，状态与进度都在这一份文件里更新
- 优先保证正确性和可验证性，避免一次性定稿（one-shot）
- 不依赖本地服务器，直接用 agent 的 Browser 工具审阅、标注和更新

## License

MIT
