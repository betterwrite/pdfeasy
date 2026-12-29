// @vitest-environment node
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { PDFEasy } from '../src/index'

describe('Server', () => {
  let cwd: string

  beforeAll(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'pdfeasy-'))
  })

  afterAll(() => rm(cwd, { recursive: true, force: true }))

  it('should have the complete file on disk when resolved', async () => {
    const pdf = new PDFEasy()

    pdf.new({ exports: { name: 'simple' } })
    pdf.add([{ raw: 'XPTO', text: {} }])

    await pdf.run({ type: 'server', cwd, serverPath: '/' })

    const content = await readFile(join(cwd, 'simple.pdf'), 'latin1')

    expect(content.startsWith('%PDF-')).toBe(true)
    expect(content.trimEnd().endsWith('%%EOF')).toBe(true)
  })

  it('should render page callbacks', async () => {
    const pdf = new PDFEasy()
    const page = vi.fn(({ Text }) => Text('PAGE', {}, { x: 50, y: 50 }))

    pdf.new({
      exports: { name: 'plugins' },
      document: { compress: false },
      plugins: [{ onBefore: () => {} }, { page: [page] }],
    })
    pdf.add([{ raw: 'XPTO', text: {} }, { pageBreak: {} }, { raw: 'XPTO' }])

    await pdf.run({ type: 'server', cwd, serverPath: '/' })

    const content = await readFile(join(cwd, 'plugins.pdf'), 'latin1')
    const hex = Buffer.from('P').toString('hex')

    expect(page).toHaveBeenCalledTimes(2)
    expect(content.match(new RegExp(`<${hex}`, 'g'))?.length).toBe(2)
  })

  it('should reject when the file cannot be written', () => {
    const pdf = new PDFEasy()

    pdf.new()
    pdf.add([{ raw: 'XPTO', text: {} }])

    return expect(
      pdf.run({ type: 'server', cwd, serverPath: '/missing' })
    ).rejects.toThrow('ENOENT')
  })
})
