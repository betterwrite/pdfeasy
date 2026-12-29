const path = require('path')
const { build } = require('esbuild')
const alias = require('esbuild-plugin-alias')

const browserPlugin = require('node-stdlib-browser/helpers/esbuild/plugin')
const stdlib = require('node-stdlib-browser')

const importPath = require('./esbuild-import-path.cjs')
const vendorSourceMap = require('./esbuild-vendor-sourcemap.cjs')
const dirnameAndFilenameSupport = require('./esbuild-dirname-and-filename.cjs')

// The package is ESM, so CJS bundles need their own extension.
const ext = { esm: 'esm.js', cjs: 'cjs' }

const client = () => {
  const make = async (format) => {
    await build({
      platform: 'browser',
      target: ['es2020'],
      color: true,
      logLevel: 'info',
      format,
      entryPoints: ['./src/index.ts'],
      outfile: `./dist/client.${ext[format]}`,
      bundle: true,
      minify: process.env.NODE_ENV === 'production',
      sourcemap: process.env.NODE_ENV === 'production',
      pure: process.env.NODE_ENV === 'production' ? ['console.log'] : [],
      inject: [require.resolve('node-stdlib-browser/helpers/esbuild/shim')],
      define: {
        global: 'global',
        process: 'process',
        Buffer: 'Buffer',
        // Referenced by pdfkit; undefined in ES modules, which breaks SSR imports.
        __filename: '"/pdfkit.js"',
      },
      plugins: [
        alias({
          // Not reachable through pdfkit's `exports`, so locate it by path.
          pdfkit: path.join(
            path.dirname(require.resolve('pdfkit')),
            'pdfkit.standalone.js'
          ),
          fontkit: require.resolve('fontkit-next'),
        }),
        browserPlugin(stdlib),
        importPath,
        vendorSourceMap,
        dirnameAndFilenameSupport,
      ],
      external: ['fontkit-next'],
    })
  }

  make('esm')
  make('cjs')
}

const node = () => {
  const make = async (format) => {
    await build({
      platform: 'node',
      format,
      target: ['node14'],
      color: true,
      logLevel: 'info',
      entryPoints: ['./src/index.ts'],
      outfile: `./dist/node.${ext[format]}`,
      // Bundled CJS deps still call `require` (e.g. for the external pdfkit),
      // which does not exist in ES modules.
      banner:
        format === 'esm'
          ? {
              js: "import { createRequire as __createRequire } from 'module';const require = __createRequire(import.meta.url);",
            }
          : {},
      bundle: true,
      sourcemap: process.env.NODE_ENV === 'production',
      minify: process.env.NODE_ENV === 'production',
      plugins: [
        alias({
          fontkit: require.resolve('fontkit-next'),
        }),
        importPath,
        vendorSourceMap,
        dirnameAndFilenameSupport,
      ],
      external: ['fontkit-next', 'pdfkit'], // TODO: Remove external pdfkit
    })
  }

  make('esm')
  make('cjs')
}

client()
node()
