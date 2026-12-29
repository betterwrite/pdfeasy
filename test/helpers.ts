import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PDFEasy } from '../src/index'
import type { Content, RunnerOptions, RunOptions } from '../src/types'

export const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVQYV2NgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII='

/** What was drawn in an uncompressed PDF. */
export const parse = (file: string) => {
  // Each `[<hex> kerning <hex>] TJ` is a line, placed by the `Tm` before it.
  const texts = [
    ...file.matchAll(
      /1 0 0 1 (\S+) (\S+) Tm\s+\/(\S+) (\S+) Tf[^[]*\[(<.*?)\] TJ/g,
    ),
  ].map(([, x, y, , size, line]) => ({
    x: Number(x),
    y: Number(y),
    size: Number(size),
    text: [...line.matchAll(/<([0-9a-f]+)>/g)]
      .map(([, hex]) => Buffer.from(hex, 'hex').toString('latin1'))
      .join('')
      .trim(),
  }))

  const images = [
    ...file.matchAll(/(\S+) 0 0 -(\S+) (\S+) (\S+) cm\s+\/I\d+ Do/g),
  ].map(([, width, height, x, bottom]) => ({
    width: Number(width),
    height: Number(height),
    x: Number(x),
    y: Number(bottom) - Number(height),
  }))

  return {
    file,
    texts,
    lines: texts.map(({ text }) => text),
    images,
    pages: file.match(/\/Type \/Page\b/g)?.length,
  }
}

/** Runs in server mode and reads the result back. */
export const render = async (
  contents: Content[],
  options: RunnerOptions = {},
  run: Partial<RunOptions> = {},
  setup?: (pdf: PDFEasy) => void,
) => {
  const cwd = await mkdtemp(join(tmpdir(), 'pdfeasy-'))

  try {
    const pdf = new PDFEasy()

    pdf.new({
      ...options,
      document: { compress: false, ...options.document },
      exports: { name: 'test' },
    })
    pdf.add(contents)
    setup?.(pdf)

    await pdf.run({ type: 'server', cwd, ...run })

    return { pdf, ...parse(await readFile(join(cwd, 'test.pdf'), 'latin1')) }
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}
