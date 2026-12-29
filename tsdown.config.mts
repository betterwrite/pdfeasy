import { defineConfig } from 'tsdown'

// JS bundles of the core are produced by scripts/build.js, which also cleans
// `dist`. Everything here must keep `clean` disabled.
export default defineConfig([
  {
    // Types only. The CJS pass still emits an `index.cjs`, which the build script
    // removes: the core JS comes from esbuild.
    entry: ['src/index.ts'],
    outDir: 'dist',
    format: ['esm', 'cjs'],
    checks: { legacyCjs: false }, // CJS is published on purpose
    clean: false,
    dts: { dtsOnly: true, sourcemap: false },
  },
  {
    entry: ['src/vue/index.ts'],
    outDir: 'dist/vue',
    format: ['esm', 'cjs'],
    checks: { legacyCjs: false }, // CJS is published on purpose
    clean: false,
    sourcemap: false,
    dts: { sourcemap: false },
    deps: { neverBundle: ['pdfeasy', 'vue'] },
  },
  {
    entry: ['src/nuxt/module.ts'],
    outDir: 'dist/nuxt',
    clean: false,
    sourcemap: false,
    dts: { sourcemap: false },
    deps: { neverBundle: ['pdfeasy', /^nuxt/] },
  },
  {
    entry: ['src/nuxt/runtime/plugin.ts'],
    outDir: 'dist/nuxt/runtime',
    clean: false,
    dts: false,
    deps: { neverBundle: ['pdfeasy', '#app'] },
  },
])
