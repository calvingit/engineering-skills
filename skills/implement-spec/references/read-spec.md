# 读取外部规格

核对用户指定的来源、版本和确认状态。没有修订号时记录可回查的版本或内容摘要。缺少编号时，在计划中分配稳定编号并注明原文位置，保留原件。

仅有 HTML 时，优先用项目已有的 `esk`，本仓库可用 `node <仓库绝对路径>/packages/cli/bin/esk.mjs`。先用 `esk --help` 核对命令，不自动安装或升级。

```sh
esk spec extract spec.html
esk spec extract spec.html --section <id>
```

先读页头、需求、验收项和编号检查结果，按需提取相关章节。工具不可用或格式不支持时直接读原文，说明检查限制。独立演示不能替代规格或验收证据。
