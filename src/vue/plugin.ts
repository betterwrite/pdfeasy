import { App, Plugin } from 'vue';
import { PDFEasy } from 'pdfeasy'

interface PluginOptions {}

export const PDFPlugin: Plugin = {
  install: (app: App, _options: PluginOptions = {}) => {
    app.config.globalProperties.$pdf = new PDFEasy();
  },
};

declare module "vue" {
  interface ComponentCustomProperties {
    $pdf: PDFEasy;
  }
}