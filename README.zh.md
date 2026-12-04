# @agents-anywhere/dsh-organize

[English](./README.md)

适用于 [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) 的纯前端插件整理扩展包。安装后在插件页新增 **「整理」** 标签页，提供可调整宽度的插件列表、自定义折叠分类、指针拖拽归类与排序、多选批量管理、分类一键启停开关，以及可选的左侧边栏与会话区入口。

![插件整理预览](./docs/preview.zh.svg)

## 功能特性

- **插件页「整理」标签页**：左侧插件列表按「未分类 → 已分类 → 未启用」顺序排列，支持拖拽调整宽度（自动持久化）、关键词搜索、状态筛选（全部 / 已启用 / 已停用），展示包名与官方标签（实验性、Beta、next 预设、配置等）。
- **自定义可折叠分类**：支持新建、重命名、折叠/展开与删除分类；同一个插件可同时加入多个分类。
- **分类一键启停开关**：每个含可启停插件的分类头部右侧提供总开关，一键批量启用或停用该分类下的全部插件。
- **多选调整模式**：点击右上角「多选」进入调整状态，支持勾选批量删除分类、按住拖动分类排序、按住拖动插件调整顺序或直接拖入其他分类，同时支持在多选模式下直接新建分类。
- **可选边栏与会话入口**：在插件详情页可开启「在左侧边栏显示」与「在会话区显示」，随时打开插件整理面板。
- **兼容性**：支持 DSH `>=0.2.2-rc.3 <0.3.0-0`，Host 侧零运行时开销。

## 在 DSH 中安装

在 DSH 的 **插件 → 添加插件** 中输入包名安装：

```text
@agents-anywhere/dsh-organize
```

或使用 DSH CLI：

```bash
dsh plugin add @agents-anywhere/dsh-organize
```

也可以直接从 GitHub 仓库安装（在 **插件 → 添加插件** 中输入仓库地址，或使用 CLI）：

```bash
dsh plugin add https://github.com/anywhere-labs/dsh-organize
```

从 Git 安装会在本机执行 `prepare` 构建脚本。pnpm ≥10 默认会先拦截 Git 依赖的构建脚本：在 DSH 界面点击 **允许这些脚本并重试**（或按 CLI 提示将其加入 profile 的 `pnpm-workspace.yaml` 的 `allowBuilds` 后重试）即可完成编译安装。

本地调试时先执行 `pnpm run build`，然后在 DSH 中直接添加本地仓库绝对路径即可。

## 本地开发

需要 Node.js `^22.19.0 || >=24.0.0` 与 `pnpm`。

```bash
pnpm install
pnpm run build      # 构建 lib/index.js 与 lib/client.js，并校验客户端 externals
pnpm run typecheck  # TypeScript 类型检查
pnpm run test       # 运行 Vitest 单元测试
pnpm run check      # 完整无头校验（build + typecheck + test）
```

## 发布到 npm

```bash
pnpm publish --access public
```

发布前 `prepublishOnly` 会自动执行 `pnpm run check`。

## 许可证

[MIT](./LICENSE)
