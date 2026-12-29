// @vitest-environment node
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PDFEasy } from '../src/index'
import type { ContentQRCode } from '../src/types'

describe('Contents - qrcode', () => {
  let cwd: string

  beforeAll(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'pdfeasy-'))
  })

  afterAll(() => rm(cwd, { recursive: true, force: true }))

  /** Width and height the image is drawn with, from its transform matrix. */
  const drawnSize = async (qrcode: ContentQRCode) => {
    const pdf = new PDFEasy()

    pdf.new({ exports: { name: 'qrcode' }, document: { compress: false } })
    pdf.add([{ raw: 'https://link', qrcode }])

    await pdf.run({ type: 'server', cwd, serverPath: '/' })

    const content = await readFile(join(cwd, 'qrcode.pdf'), 'latin1')
    const [, width, height] =
      content.match(/([\d.]+) 0 0 -([\d.]+) [\d.]+ [\d.]+ cm\s+\/I1 Do/) || []

    return [Number(width), Number(height)]
  }

  it('should have a small square default size', async () => {
    expect(await drawnSize({})).toEqual([100, 100])
  })

  it('should push the next content below it', async () => {
    const pdf = new PDFEasy()

    pdf.new({ exports: { name: 'flow' } })

    const top = pdf.pdfkit!.y

    pdf.add([{ raw: 'https://link', qrcode: {} }])

    await pdf.run({ type: 'server', cwd, serverPath: '/' })

    expect(pdf.pdfkit!.y).toBe(top + 100)
  })

  it('should respect a custom size', async () => {
    expect(await drawnSize({ size: { width: 200 } })).toEqual([200, 200])
  })
})
