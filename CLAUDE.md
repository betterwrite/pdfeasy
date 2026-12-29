# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

PDFEasy is a client/server-side PDF generator built on top of [PDFKit](https://pdfkit.org/). It is a **single package** (`pdfeasy`) managed with **pnpm** — no workspaces, one `package.json` and one lockfile at the root. `pnpm-workspace.yaml` only holds pnpm settings (pnpm 11+ reads them nowhere else).

### Entry points

| Import | Source | Description |
|---|---|---|
| `pdfeasy` | `src/index.ts` | Core library — the main PDF generation engine |
| `pdfeasy/vue` | `src/vue` | Vue 3 plugin and composable (`usePDF`) |
| `pdfeasy/nuxt` | `src/nuxt` | Nuxt module wrapping the core |

`vue` and `nuxt` are optional peer dependencies. The wrappers import the core as `pdfeasy` (package self-reference), never by relative path, so the consumer's bundler picks the right core bundle.

### Apps (not published)

| Folder | Description |
|---|---|
| `demo` | Vite demo of the core |
| `demo-nuxt` | Minimal Nuxt app using `pdfeasy/nuxt` |
| `playground` | Nuxt playground with editor, deployed to GitHub Pages |

They have no `package.json`; their dependencies are root `devDependencies`, and they consume the built `dist`.

## Commands

All commands run from the repo root.

```bash
pnpm install          # Install deps (pnpm required)
pnpm build            # Build everything (dev mode)
pnpm build:prod       # Build everything (production, minified)
pnpm test             # Production build, then vitest with coverage
pnpm vitest run test/<file>.test.ts   # Single test file
pnpm format           # Prettier
pnpm demo             # Vite demo, port 3000
pnpm demo:nuxt        # Minimal Nuxt demo
pnpm play:dev         # Playground dev server
pnpm node:script      # Server-side example scripts
```

The build uses a custom **ESBuild** script at `scripts/build.cjs` — it produces four bundles: `client.cjs`, `client.esm.js`, `node.cjs`, `node.esm.js`. `tsdown` (`tsdown.config.mts`) then generates the core type declarations and builds `dist/vue` and `dist/nuxt`; it must not clean `dist`.

## Architecture

### Core (`src`)

The `PDFEasy` class in [`runner.ts`](src/runner.ts) is the central object. It is exported as a singleton default (`new PDFEasy()`).

Key public API methods: `new()` → `add()` → `run()`.

- **`new(options?)`** — Resets state and initializes a `PDFDocumentWithTables` (pdfkit-table) instance. If any plugin has `page` callbacks, `bufferPages: true` is set automatically on the PDFKit document.
- **`add(contents)`** — Pushes `Content[]` items into the pipeline queue.
- **`run(options?)`** — Executes the pipeline. Supports `type: 'client'` (browser, via blob-stream + file-saver) and `type: 'server'` (Node.js, writes to disk with `createWriteStream`).

Internal flow inside `run()`:
1. `setExternalFonts` — fetches and registers custom fonts via `vfs.ts`
2. `pipeline()` — iterates `contents`, calls `resolveContent()` per item
3. `pageHandler()` — after pipeline finishes, iterates buffered pages for plugin `page` callbacks
4. `pdfkit.end()` — finalises the PDF

### Content resolution (`resolvers.ts`)

`resolveContent()` dispatches on content type (text/paragraph, image, svg, lineBreak, pageBreak, checkbox, list, table, form/formulary, qrcode, stack). Each type has its own rendering logic using PDFKit primitives.

### Plugins (`plugins.ts`)

Plugins are objects with optional `cover`, `background`, `page[]`, `onBefore`, and `onAfter` hooks.

- `background` callback runs before each content item via `runPluginBackground()` and can inject a full-page image.
- `page[]` callbacks run after the full pipeline via `pageHandler()`, iterating buffered pages to add headers/footers/page numbers.

### Font handling (`vfs.ts`)

`setExternalFonts()` fetches remote `.ttf` files (or reads local ones) and registers them with PDFKit. When `advanced.fontsPurge` is `true` (default), only fonts actually referenced in `contents` are loaded.

### Color (`utils.ts`)

When `colorSchema: 'CMYK'` is passed to `run()`, all hex colors in content are converted to CMYK arrays before rendering.

### Vue wrapper (`src/vue`)

Provides a `PDFPlugin` (Vue install) and `usePDF()` composable that wraps the singleton `pdfeasy` instance. Built with `tsdown`.

### Nuxt wrapper (`src/nuxt`)

A Nuxt module that injects the core as `$pdf` via `useNuxtApp()`.

## Dual Bundle (client vs. node)

The build produces separate client and node bundles because the browser requires polyfills (`path-browserify`, `crypto-browserify`, `stream-browserify`) defined in the `browser` field of `package.json`. The `esbuild-plugin-*` plugins in the build script handle these substitutions.

## Testing

Tests live in `test/`. The test environment is `happy-dom` (configured in `vitest.config.mts`). Tests require a production build to exist first — `pnpm test` handles this automatically via `pnpm build:prod && vitest run --coverage`.

`test/setup.ts` loads pdfkit before the `document` global exists; its CJS build otherwise mistakes the test process for a browser.

Coverage must stay above 90% (`thresholds` in `vitest.config.mts`). `test/helpers.ts` renders contents in server mode and parses what was drawn. `pdfeasy` and `#app` are aliased to the source there.

Coverage is collected from `src/` only, excluding `dist/`, `examples/`, and `scripts/`.
