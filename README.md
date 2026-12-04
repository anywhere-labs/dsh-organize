# @agents-anywhere/dsh-organize

[中文说明](./README.zh.md)

A pure-frontend plugin organizer bundle for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness). It adds an **Organize** (`整理`) tab to the DSH Plugins page with custom collapsible categories, pointer drag-and-drop categorization and reordering, multi-select batch category management, per-category master switches, and optional left-sidebar or conversation-view placement.

![Organize tab preview](./docs/preview.svg)

## Features

- **Organize tab in Plugins**: Resizable left plugin list (persisted in `localStorage`) ordered by Uncategorized → Categorized → Disabled, with search, status filters (`All` / `On` / `Off`), package names, and official badges (`Experimental`, `Beta`, `Next Preset`, `Config`).
- **Custom collapsible categories**: Create, rename, collapse/expand, and delete custom categories; a plugin can belong to multiple categories.
- **Per-category master switch**: Toggle all switchable plugins in a category on or off with one switch.
- **Select & arrange mode**: Enter multi-select mode from the top-right toolbar to batch-delete categories, drag to reorder categories, drag to reorder plugins inside a category, or drag plugins directly into another category.
- **Optional sidebar & conversation entries**: Configure extra placement toggles on the plugin's detail page to open Plugin Organize from the left sidebar or alongside conversations.
- **DSH 0.2.2+ compatible**: Supports DSH `>=0.2.2-rc.3 <0.3.0-0` with zero Host runtime overhead.

## Installation in DSH

Install directly from the DSH **Plugins → Add plugin** dialog using:

```text
@agents-anywhere/dsh-organize
```

Or via the DSH CLI:

```bash
dsh plugin add @agents-anywhere/dsh-organize
```

You can also install directly from GitHub in **Plugins → Add plugin** or via the CLI:

```bash
dsh plugin add https://github.com/anywhere-labs/dsh-organize
```

Installing from Git runs the package's `prepare` build script locally. Because pnpm ≥10 blocks Git dependency `prepare` scripts by default, approve the build prompt on the first attempt (**Allow these scripts and retry** in the DSH UI, or add the printed key to `allowBuilds` in your profile's `pnpm-workspace.yaml` and re-run).

For local development, build first (`pnpm run build`) and install the local repository path in DSH.

## Development

Requires Node.js `^22.19.0 || >=24.0.0` and `pnpm`.

```bash
pnpm install
pnpm run build      # Builds lib/index.js + lib/client.js and verifies client externals
pnpm run typecheck  # TypeScript check
pnpm run test       # Vitest unit tests
pnpm run check      # Full headless gate (build + typecheck + test)
```

## Publishing

```bash
pnpm publish --access public
```

`prepublishOnly` automatically runs `pnpm run check` before publishing.

## License

[MIT](./LICENSE)
