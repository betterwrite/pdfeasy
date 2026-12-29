/// <reference types="vitest" />
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const root = import.meta.dirname

export default defineConfig({
  resolve: {
    alias: [
      // The wrappers import the core by name: test them against the source.
      { find: /^pdfeasy$/, replacement: resolve(root, 'src/index.ts') },
      // Only exists inside a Nuxt app.
      {
        find: /^#app$/,
        replacement: resolve(root, 'node_modules/nuxt/dist/app/index.js'),
      },
    ],
  },
  test: {
    testTimeout: 10000,
    environment: 'happy-dom',
    setupFiles: ['./test/setup.ts'],
    coverage: {
      include: ['src'],
      exclude: ['examples', 'dist', 'scripts', 'node_modules'],
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
    },
  },
})