// https://nuxt.com/docs/api/configuration/nuxt-config
const description = 'Test pdfeasy npm package without install it!'

export default defineNuxtConfig({
  ssr: false,
  hooks: {
    // On Windows, Nuxt registers this driver as a `file://` URL, which the
    // prerenderer's bundler only reaches as an undeclared external.
    'nitro:init'(nitro) {
      nitro.hooks.hook('prerender:config', (config) => {
        const driver = config.storage?.['internal:nuxt:prerender']?.driver

        if (driver?.startsWith('file:')) {
          config.rollupConfig = {
            ...config.rollupConfig,
            external: [driver],
          }
        }
      })
    },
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
  vite: {
    build: {
      // monaco-editor alone is several MB
      chunkSizeWarningLimit: 10000,
      rolldownOptions: { checks: { bundlerTimings: false } },
    },
  },
  app: {
    baseURL: '/pdfeasy/',
    head: {
      htmlAttrs: { lang: 'en-US' },
      title: 'PDFEasy Playground',
      link: [
        { rel: 'canonical', href: 'https://betterwrite.github.io/pdfeasy/' },
        { rel: 'icon', href: '/pdfeasy/favicon.ico' },
      ],
      meta: [
        { name: 'description', content: description },
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: 'PDFEasy Playground' },
        { property: 'og:description', content: description },
        {
          property: 'og:url',
          content: 'https://betterwrite.github.io/pdfeasy/',
        },
      ],
    },
  },
  modules: [
    'pdfeasy/nuxt',
    'nuxt-monaco-editor',
    '@unocss/nuxt',
    '@vueuse/nuxt'
  ],
  unocss: {
    preflight: true,
    webFonts: {
      // The default gives up after 2s and ships the page without its fonts.
      timeouts: false,
      fonts: {
        poppins: 'Poppins',
        raleway: 'Raleway'
      }
    },
    theme: {
      colors: {
        'primary': '#121212',
        'secondary': '#161616'
      },
    }
  }
})
