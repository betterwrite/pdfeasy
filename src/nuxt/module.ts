import { fileURLToPath } from 'url'
import { defineNuxtModule, addPlugin, createResolver } from 'nuxt/kit'
import type { NuxtModule } from 'nuxt/schema'
// Loads the module augmented below; `declare module` alone does not.
import type {} from 'nuxt/app'
import { PDFEasy } from 'pdfeasy'

export interface ModuleOptions {}

const pdfeasyModule: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'pdfeasy/nuxt',
    configKey: 'pdfeasy',
    compatibility: {
      nuxt: '>=3.0.0',
    },
  },
  setup (_options, nuxt) {
    const { resolve } = createResolver(import.meta.url)
    const runtimeDir = fileURLToPath(new URL('./runtime', import.meta.url))

    nuxt.options.build.transpile.push(runtimeDir)

    addPlugin(resolve(runtimeDir, 'plugin'))
  }
})

export default pdfeasyModule

declare module 'nuxt/app' {
  interface NuxtApp {
    $pdf: PDFEasy
  }
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $pdf: PDFEasy
  }
}