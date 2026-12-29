/// <reference types="vitest" />
import { defineConfig } from 'vite'

export default defineConfig({
  test: {
    testTimeout: 10000,
    environment: 'happy-dom',
    setupFiles: ['./test/setup.ts'],
    coverage: {
      include: ['src'],
      exclude: ['examples', 'dist', 'scripts', 'node_modules']
    }
  },
})