import { defineNuxtConfig } from 'nuxt/config'
import MyModule from 'pdfeasy/nuxt'

export default defineNuxtConfig({
  hooks: {
    // Nuxt still sets Vite's deprecated `css.devSourcemap`; pass it by its new name.
    'vite:extendConfig'(config) {
      if (config.css?.devSourcemap === undefined) return

      const { devSourcemap, ...css } = config.css

      Object.assign(config, {
        css,
        dev: { ...config.dev, sourcemap: { css: devSourcemap } },
      })
    },
  },
  modules: [
    MyModule
  ]
})
