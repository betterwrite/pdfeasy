// @vitest-environment node
import { existsSync } from 'node:fs'
import { addPlugin } from 'nuxt/kit'
import { describe, expect, it, vi } from 'vitest'
import { PDFEasy } from '../src/index'
import nuxtModule from '../src/nuxt/module'
import plugin from '../src/nuxt/runtime/plugin'

// Both need a running Nuxt, so keep only what the module hands to them.
vi.mock('nuxt/kit', async (original) => ({
  ...(await original<typeof import('nuxt/kit')>()),
  addPlugin: vi.fn(),
  defineNuxtModule: (definition: unknown) => definition,
}))
vi.mock('#app', () => ({ defineNuxtPlugin: (setup: unknown) => setup }))

describe('Nuxt', () => {
  it('should register and transpile the runtime plugin', async () => {
    const nuxt = { options: { build: { transpile: [] as string[] } } }
    const { meta, setup } = nuxtModule as any

    await setup({}, nuxt)

    const [path] = vi.mocked(addPlugin).mock.calls[0] as [string]

    expect(meta.configKey).toBe('pdfeasy')
    expect(existsSync(`${path}.ts`)).toBe(true)
    expect(nuxt.options.build.transpile).toHaveLength(1)
  })

  it('should provide $pdf', () => {
    const provide = vi.fn()

    ;(plugin as any)({ provide })

    expect(provide).toHaveBeenCalledWith('pdf', expect.any(PDFEasy))
  })
})
