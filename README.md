# Engineering Skills

面向软件工程协作的 Agent Skills Monorepo，包含需求澄清、规格实施、代码审查和交互式审查。

## Skills

- `html-spec` 调查现状、访谈并产出带 `R#` / `AC#` 编号的可离线需求规格。
- `spec-implement` 按已确认规格制定方案、实施并记录逐项验收证据。
- `code-review` 进行证据驱动的代码审查，默认输出 Markdown。
- `interactive-review` 将代码审查结果渲染为可交互 HTML，支持图表、草稿和反馈。

## CLI

需要脚本能力时安装一次共享 CLI：

```sh
npm install -g @calvingit/engineering-skills
esk --help
```

也可以临时指定版本执行：

```sh
npx @calvingit/engineering-skills@1.0.0 spec extract path/to/spec.html
```

CLI 源码位于 `packages/cli`。生成的 HTML 会按需内嵌所需浏览器资源，打开 HTML 时无需安装 CLI 或联网。

## 安装 Skills

```sh
npx skills add calvingit/engineering-skills --skill html-spec
npx skills add calvingit/engineering-skills --skill spec-implement
npx skills add calvingit/engineering-skills --skill code-review
npx skills add calvingit/engineering-skills --skill interactive-review
```

## 本地开发

```sh
npm install
npm test
node packages/cli/bin/esk.mjs --help
```

本仓库合并了 `html-spec` 与 `code-review` 的独立 Git 历史。旧仓库在迁移验证完成前继续保留。

## License

MIT
