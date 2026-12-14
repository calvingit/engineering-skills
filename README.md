# html-spec

手动触发的规划 skill。通过深度访谈，生成一份自包含的中文 HTML 活文档，作为功能/项目的单一事实来源。

## 功能

- 深度访谈澄清需求（grilling）
- 输出详细规格、设计方案、计划切片
- 设计方案支持简单可点击原型，方便 UI 改动前后对照
- 切片状态、验收标准、进度全部保存在 HTML 内，可直接用 agent Browser 工具打开标注和更新
- 强制切片格式：ID / 标题 / 完成后状态 / 验收标准 / 依赖 / 状态 / 备注
- Linear 式简洁朴素样式，高对比亮色主题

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

- 收敛 cstack 中的 grilling → to-spec → design solution → plan slices
- 单一 HTML 文件作为活文档，状态与进度持久化在其中
- 优先正确性与可验证性，避免 one-shot
- 不依赖本地服务器，直接用 Browser 工具审阅和标注

## License

MIT
