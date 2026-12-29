import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h } from 'vue'
import { PDFEasy } from '../src/index'
import { PDFPlugin, usePDF } from '../src/vue'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Vue', () => {
  it('should share the plugin instance with usePDF and templates', () => {
    let fromSetup: PDFEasy | undefined

    const app = createApp({
      setup() {
        fromSetup = usePDF()

        return () => h('div')
      },
    })

    app.use(PDFPlugin)
    app.mount(document.createElement('div'))

    expect(fromSetup).toBeInstanceOf(PDFEasy)
    expect(app.config.globalProperties.$pdf).toBe(fromSetup)
  })

  it('should warn outside of setup', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(() => usePDF()).toThrow()
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Vue instance not exists'),
    )
  })
})
