// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  ssr: false,
  site: {
    url: 'https://betterwrite.github.io',
    name: 'PDFEasy Playground',
    description: 'Test pdfeasy npm package without install it!',
    defaultLocale: 'en-US',
  },
  // robots.txt cannot be served under a base URL; the others need SSR.
  robots: { robotsTxt: false },
  ogImage: { enabled: false },
  aiReady: { enabled: false },
  app: {
    baseURL: '/pdfeasy/'
  },
  modules: [
    'pdfeasy/nuxt',
    '@nuxtjs/seo',
    'nuxt-monaco-editor',
    '@unocss/nuxt',
    '@vueuse/nuxt'
  ],
  unocss: {
    preflight: true,
    webFonts: {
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
