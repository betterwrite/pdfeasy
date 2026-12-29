import { defineConfig } from 'tsup'

// JS bundles of the core are produced by scripts/build.js, which also cleans
// `dist`. Everything here must keep `clean` disabled.
export default defineConfig([
  {
    entry: ['src/index.ts'],
    outDir: 'dist',
    dts: { only: true },
  },
  {
    entry: ['src/vue/index.ts'],
    outDir: 'dist/vue',
    format: ['esm', 'cjs'],
    splitting: false,
    dts: true,
    external: ['pdfeasy', 'vue'],
  },
  {
    entry: ['src/nuxt/module.ts'],
    outDir: 'dist/nuxt',
    format: ['esm'],
    // esbuild empties `import.meta` for targets below es2020.
    target: 'es2020',
    dts: true,
    external: ['pdfeasy', 'nuxt'],
  },
  {
    // ESM only: Nuxt resolves `runtime/plugin` without an extension and could
    // pick a CJS build instead.
    entry: ['src/nuxt/runtime/plugin.ts'],
    outDir: 'dist/nuxt/runtime',
    format: ['esm'],
    target: 'es2020',
    external: ['pdfeasy', '#app'],
  },
])
