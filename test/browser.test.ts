import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveAs } from 'file-saver'
import { PDFEasy } from '../src/index'
import { getDataUri } from '../src/http'
import type { Content, PDFRunEmitOption, RunnerOptions } from '../src/types'
import { PNG } from './helpers'

vi.mock('file-saver', () => ({ saveAs: vi.fn() }))

const HTTP = 'https://link/image.png'

/** Every address loaded by an `Image`; those with `broken` fail. */
let loaded: string[]

beforeEach(() => {
  loaded = []

  // happy-dom neither loads images nor draws on a canvas.
  vi.stubGlobal(
    'Image',
    class {
      onload?: () => void
      onerror?: () => void
      naturalWidth = 1
      naturalHeight = 1

      setAttribute() {}

      set src(url: string) {
        loaded.push(url)
        queueMicrotask(() =>
          url.includes('broken') ? this.onerror?.() : this.onload?.(),
        )
      }
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as any)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(PNG)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const run = async (
  contents: Content[],
  options?: RunnerOptions,
  clientEmit: PDFRunEmitOption = 'none',
) => {
  const pdf = new PDFEasy()

  pdf.new(options)

  const image = vi.spyOn(pdf.pdfkit!, 'image')

  pdf.add(contents)

  return { pdf, image, result: await pdf.run({ clientEmit }) }
}

describe('Browser - emit', () => {
  it('should return a blob url by default', async () => {
    const pdf = new PDFEasy()

    pdf.new()
    pdf.add(['a'])

    expect(await pdf.run()).toMatch(/^blob:/)
  })

  it('should save with the given name', async () => {
    const { result } = await run(['a'], { exports: { name: 'report' } }, 'save')

    expect(result).toBe('done')
    expect(saveAs).toHaveBeenLastCalledWith(expect.any(Blob), '/report.pdf')
  })

  it('should save with a default name', async () => {
    await run(['a'], undefined, 'save')

    expect(saveAs).toHaveBeenLastCalledWith(expect.any(Blob), '/New PDF.pdf')
  })

  it('should open in another tab', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)

    await run(['a'], undefined, 'open-link')

    expect(open).toHaveBeenCalledWith(
      expect.stringMatching(/^blob:/),
      '_blank',
      'noopener,noreferrer',
    )
  })

  it('should reject an unknown emit', () =>
    expect(run(['a'], undefined, 'print' as PDFRunEmitOption)).rejects.toBe(
      'Client emit is wrong!',
    ))
})

describe('Browser - run', () => {
  it('should create the document when new() was not called', async () => {
    const pdf = new PDFEasy()

    pdf.add(['a'])

    expect(await pdf.run({ clientEmit: 'none' })).toBe('done')
    expect(pdf.pdfkit).not.toBeNull()
  })

  it('should reject without contents', () =>
    expect(run([])).rejects.toMatch('Are you sure you added the contents'))

  it('should reject when a content fails', () =>
    expect(run([{ raw: 'not an image', image: {} }])).rejects.toThrow())

  it('should run in client mode with auto', async () => {
    const pdf = new PDFEasy()

    pdf.new()
    pdf.add(['a'])

    expect(await pdf.run({ type: 'auto' })).toMatch(/^blob:/)
  })

  it('should reject when a page callback throws', () =>
    expect(
      run(['a'], {
        plugins: [
          {
            page: [
              () => {
                throw new Error('boom')
              },
            ],
          },
        ],
      }),
    ).rejects.toThrow('boom'))

  it('should call onAfter', async () => {
    const onAfter = vi.fn()

    await run(['a'], { plugins: [{ page: [], onAfter }] })

    expect(onAfter).toHaveBeenCalledOnce()
  })

  it('should load only the fonts in use, also from stacks', async () => {
    const fetch = vi.fn(async () => new Response(new Uint8Array([0])))
    vi.stubGlobal('fetch', fetch)

    const font = (name: string) => ({
      name,
      normal: `https://link/${name}`,
      bold: `https://link/${name}`,
      italic: `https://link/${name}`,
      bolditalic: `https://link/${name}`,
    })
    const pdf = new PDFEasy()

    pdf.new()
    pdf.addFonts([font('Used'), font('Unused')])
    pdf.add(['a', { stack: ['b', { raw: 'c', text: { font: 'Used' } }] }])

    // The bytes are not a real font: only the selection matters here.
    await pdf.run({ clientEmit: 'none' }).catch(() => {})

    expect(pdf.fonts.map(({ name }) => name)).toEqual(['Used'])
  })
})

describe('Browser - images', () => {
  it('should convert a remote image before drawing it', async () => {
    const { image } = await run([{ raw: HTTP, image: {} }])

    expect(loaded).toEqual([HTTP])
    expect(image.mock.calls[0][0]).toBe(PNG)
  })

  it('should reject when a remote image does not load', () =>
    expect(getDataUri('https://broken')).rejects.toThrow('https://broken'))

  it('should reject the run when a remote image does not load', () =>
    expect(run([{ raw: 'https://broken', image: {} }])).rejects.toThrow(
      'https://broken',
    ))

  it('should draw a svg as png', async () => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL')
    const { image } = await run([
      {
        raw: '<svg xmlns="http://www.w3.org/2000/svg" width="1"></svg>',
        svg: { size: { width: 50 } },
      },
    ])

    expect((createObjectURL.mock.calls[0][0] as Blob).type).toContain(
      'image/svg+xml',
    )
    expect(image.mock.calls[0][0]).toBe(PNG)
    expect(image.mock.calls[0][3]).toMatchObject({ width: 50 })
  })

  it.each([
    '<svg width="1"></svg>',
    '<svg></svg>',
    '<svg width="1" xmlns="http://www.w3.org/2000/svg"></svg>',
  ])('should send %s as valid XML', async (raw) => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL')

    await run([{ raw, svg: {} }])

    const sent = await (createObjectURL.mock.calls[0][0] as Blob).text()
    const [tag] = sent.match(/<svg[^>]*>/)!

    // Attributes separated by spaces, with a single xmlns.
    expect(tag).toMatch(/^<svg(\s+\w+="[^"]*")+>$/)
    expect(tag.match(/xmlns=/g)).toHaveLength(1)
  })

  it('should reject when the svg does not load', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:broken')

    return expect(run([{ raw: '<svg />', svg: {} }])).rejects.toThrow('svg')
  })
})

describe('Browser - remote background', () => {
  const contents: Content[] = ['a', { pageBreak: {} }, 'b']
  const plugins = [{ background: () => HTTP, page: [] }]

  it('should request it once', async () => {
    const { image } = await run(contents, { plugins })

    expect(loaded).toEqual([HTTP])
    expect(image).toHaveBeenCalledTimes(2)
  })

  it('should request it per page without backgroundPurge', async () => {
    await run(contents, { plugins, advanced: { backgroundPurge: false } })

    expect(loaded).toEqual([HTTP, HTTP])
  })
})
