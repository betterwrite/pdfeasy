// @vitest-environment node
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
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

    const file = await readFile(join(cwd, 'plugins.pdf'), 'latin1')
    // The random file ID is also written as `<hex>`.
    const content = file.replace(/\/ID \[.*?\]/s, '')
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

  describe('Local fonts', () => {
    const publicDir = resolve('demo/public')

    const runWithFont = async (name: string, normal: string) => {
      const pdf = new PDFEasy()

      pdf.new({ exports: { name } })
      pdf.addFonts([
        {
          name: 'Roboto',
          normal,
          bold: normal,
          italic: normal,
          bolditalic: normal,
        },
      ])
      pdf.add([{ raw: 'XPTO', text: { font: 'Roboto' } }])

      // Fonts and output share `cwd`, so point the output back to the temp dir.
      await pdf.run({
        type: 'server',
        cwd: publicDir,
        serverPath: `/${relative(publicDir, cwd)}`,
      })

      return readFile(join(cwd, `${name}.pdf`), 'latin1')
    }

    it('should load a path relative to cwd', async () => {
      expect(
        await runWithFont('relative', 'fonts/Roboto-Regular.ttf')
      ).toContain('Roboto-Regular')
    })

    it('should load an absolute path', async () => {
      expect(
        await runWithFont(
          'absolute',
          join(publicDir, 'fonts/Roboto-Regular.ttf')
        )
      ).toContain('Roboto-Regular')
    })

    it('should reject when the font does not exist', () =>
      expect(runWithFont('missing', 'fonts/Missing.ttf')).rejects.toThrow(
        'ENOENT'
      ))
  })
})
