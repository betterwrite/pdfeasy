import { createRequire } from 'node:module'
import { vi } from 'vitest'

// pdfkit's CJS build assumes a browser whenever `document` exists and then fails
// to locate its own files. Load it once before happy-dom's `document` is visible.
vi.stubGlobal('document', undefined)
createRequire(import.meta.url)('pdfkit')
vi.unstubAllGlobals()
