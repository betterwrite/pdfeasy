// @vitest-environment node
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PDFEasy } from '../src/index'
import type { Content } from '../src/types'

describe('Contents - list', () => {
  let cwd: string

  beforeAll(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'pdfeasy-'))
  })

  afterAll(() => rm(cwd, { recursive: true, force: true }))

  const render = async (contents: Content[]) => {
    const pdf = new PDFEasy()

    pdf.new({ exports: { name: 'list' }, document: { compress: false } })
    pdf.add(contents)

    await pdf.run({ type: 'server', cwd, serverPath: '/' })

    const file = await readFile(join(cwd, 'list.pdf'), 'latin1')

    // Each `[<hex> kerning <hex>] TJ` is a line of text.
    const lines = [...file.matchAll(/\[(<.*?)\] TJ/g)].map(([, line]) =>
      [...line.matchAll(/<([0-9a-f]+)>/g)]
        .map(([, hex]) => Buffer.from(hex, 'hex').toString('latin1'))
        .join('')
        .trim()
    )

    // Only circles are drawn with curves here.
    return { lines, hasCircle: / c\n/.test(file) }
  }

  it('should number the items, restarting on each list', async () => {
    const { lines, hasCircle } = await render([
      { raw: 'A', list: { style: 'counter' } },
      { raw: 'B', list: { style: 'counter' } },
      { raw: 'text', text: {} },
      { raw: 'C', list: { style: 'counter' } },
    ])

    expect(lines).toEqual(['1. A', '2. B', 'text', '1. C'])
    expect(hasCircle).toBe(false)
  })

  it('should draw a circle', async () => {
    const { lines, hasCircle } = await render([
      { raw: 'A', list: { style: 'circle' } },
    ])

    expect(lines).toEqual(['A'])
    expect(hasCircle).toBe(true)
  })

  it('should draw a styled item once', async () => {
    const { lines } = await render([
      { raw: 'A', list: { style: 'counter' }, text: { bold: true } },
    ])

    expect(lines).toEqual(['1. A'])
  })
})
