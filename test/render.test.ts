// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Content } from '../src/types'
import { pdfDefaults } from '../src/utils'
import { PNG, render } from './helpers'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Render - text', () => {
  it('should flow each kind of text down the page', async () => {
    const { texts, lines } = await render([
      { raw: 'object', text: {} },
      { raw: 'raw' },
      'string',
    ])

    expect(lines).toEqual(['object', 'raw', 'string'])
    expect(texts.map(({ x }) => x)).toEqual([72, 72, 72])
    expect(texts[0].y).toBeGreaterThan(texts[1].y)
    expect(texts[1].y).toBeGreaterThan(texts[2].y)
  })

  it('should apply the style', async () => {
    const { texts, file } = await render([
      {
        raw: 'styled',
        text: {
          font: 'Courier',
          fontSize: 30,
          color: '#FF0000',
          opacity: 0.5,
          indent: 10,
          align: 'center',
          paragraphMargin: 5,
          lineHeight: 5,
        },
      },
    ])

    expect(texts[0].size).toBe(30)
    expect(texts[0].x).toBeGreaterThan(72)
    expect(file).toContain('/BaseFont /Courier')
    expect(file).toMatch(/\/DeviceRGB cs\s+1 0 0 scn/)
    expect(file).toContain('/ca 0.5')
  })

  it('should link to a destination', async () => {
    const { file } = await render([
      { raw: 'target', text: { destination: 'here' } },
      { raw: 'link', text: { go: 'here' } },
    ])

    expect(file).toMatch(/\/S \/GoTo\s+\/D \(here\)/)
  })

  it('should use custom defaults', async () => {
    const defaults = pdfDefaults()
    defaults.text.fontSize = 40

    const { texts } = await render([{ raw: 'big', text: {} }], {}, {}, (pdf) =>
      pdf.defaults(defaults),
    )

    expect(texts[0].size).toBe(40)
  })

  it('should convert colors to CMYK', async () => {
    const { file } = await render(
      [{ raw: 'red', text: { color: '#FF0000' } }],
      {},
      { colorSchema: 'CMYK' },
    )

    expect(file).toMatch(/\/DeviceCMYK cs\s+0 1 1 0 scn/)
  })

  it('should offset by position and return to the margin after it', async () => {
    const { texts } = await render([
      { raw: 'moved', text: {}, position: { x: 100, y: 50 } },
      { raw: 'back', text: {} },
    ])
    const [plain] = (await render([{ raw: 'plain', text: {} }])).texts

    expect(texts[0].x).toBe(plain.x + 100)
    expect(texts[0].y).toBe(plain.y - 50)
    expect(texts[1].x).toBe(72)
  })

  it('should ignore text without raw', async () => {
    expect((await render([{ text: {} }, 'end'])).lines).toEqual(['end'])
  })
})

describe('Render - stack', () => {
  it('should put styled pieces on the same line', async () => {
    const { texts, lines } = await render([
      {
        stack: [
          { raw: 'one ', text: { bold: true } },
          { raw: 'two', text: { color: '#00FF00', fontSize: 16 } },
        ],
      },
    ])

    expect(lines).toEqual(['one', 'two'])
    expect(texts[0].y).toBeCloseTo(texts[1].y, 0)
  })

  it('should accept strings and skip pieces without text', async () => {
    const { lines } = await render([
      { stack: ['string', { raw: 'no text' }, { text: {} }] },
    ])

    expect(lines).toEqual(['string'])
  })
})

describe('Render - breaks', () => {
  it('should add space with a line break', async () => {
    const gap = async (contents: Content[]) => {
      const { texts } = await render(['a', ...contents, 'b'])
      const y = (text: string) => texts.find((item) => item.text === text)!.y

      return y('a') - y('b')
    }

    const none = await gap([])
    const normal = await gap([{ lineBreak: {} }])
    const large = await gap([{ lineBreak: { spacing: 50 } }])

    expect(normal).toBeGreaterThan(none)
    expect(large - normal).toBeCloseTo(45)
  })

  it('should add pages', async () => {
    expect((await render(['a', { pageBreak: {} }, 'b'])).pages).toBe(2)
    expect((await render(['a', { pageBreak: { pages: 3 } }, 'b'])).pages).toBe(
      4,
    )
  })
})

describe('Render - image', () => {
  it('should fill the width between the margins', async () => {
    const { images } = await render([{ raw: PNG, image: {} }])

    expect(images).toEqual([{ width: 468, height: 468, x: 72, y: 72 }])
  })

  it('should respect size and place', async () => {
    const { images } = await render([
      { raw: PNG, image: { x: 10, y: 20, size: { width: 30 } } },
      { raw: PNG, image: { size: { scale: 5 } } },
    ])

    expect(images).toEqual([
      { width: 30, height: 30, x: 10, y: 20 },
      { width: 5, height: 5, x: 72, y: 72 },
    ])
  })

  it('should respect width and height together', async () => {
    const { images } = await render([
      { raw: PNG, image: { size: { width: 30, height: 40 } } },
    ])

    expect(images).toEqual([{ width: 30, height: 40, x: 72, y: 72 }])
  })

  it('should ignore images and qrcodes without raw', async () => {
    const { images } = await render([{ image: {} }, { qrcode: {} }, 'end'])

    expect(images).toEqual([])
  })

  it('should warn when the qrcode cannot be generated', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    // Above the capacity of the format.
    const { images } = await render([{ raw: 'x'.repeat(5000), qrcode: {} }])

    expect(images).toEqual([])
    expect(warn).toHaveBeenCalledWith('[PDFEASY]: Unexpected QRCode gen.')
  })

  it('should draw the cover over the whole first page', async () => {
    const { images } = await render(['text'], { cover: PNG })

    expect(images).toEqual([{ width: 612, height: 792, x: 0, y: 0 }])
  })
})

describe('Render - checkbox', () => {
  it('should draw a field with its label', async () => {
    const { file, lines } = await render([
      {
        raw: 'accept',
        checkbox: {
          size: 20,
          backgroundColor: '#FF0000',
          borderColor: '#00FF00',
        },
      },
    ])

    expect(lines).toEqual(['accept'])
    expect(file.match(/\/FT \/Btn/g)).toHaveLength(1)
    expect(file).toContain('/BG [1 0 0]')
    expect(file).toContain('/BC [0 1 0]')
  })

  it('should use the default colors', async () => {
    const { file } = await render([{ raw: 'accept', checkbox: {} }])

    expect(file).toContain('/BG [1 1 1]')
    expect(file).toContain('/BC [0 0 0]')
  })
})

describe('Render - several fields', () => {
  it('should keep every checkbox, each with its own name', async () => {
    const { file, lines } = await render([
      { raw: 'a', checkbox: {} },
      { raw: 'b', checkbox: {} },
    ])

    expect(lines).toEqual(['a', 'b'])
    expect(file.match(/\/Type \/Catalog/g)).toHaveLength(1)
    expect(file.match(/\/Fields \[\d+ 0 R \d+ 0 R\]/g)).toHaveLength(1)
    // Fields with the same name are toggled together.
    expect(file.match(/\/T \(.*?\)/g)).toEqual([
      '/T (checked)',
      '/T (checked-2)',
    ])
  })

  it('should keep every form block', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { file } = await render([
      { form: [{ name: 'first', type: 'text' }] },
      { form: [{ name: 'second', type: 'text' }] },
    ])

    expect(file).toContain('/T (first)')
    expect(file).toContain('/T (second)')
    expect(file).toMatch(/\/Fields \[\d+ 0 R \d+ 0 R\]/)
  })
})

describe('Render - table', () => {
  it('should draw title, headers and rows', async () => {
    const { lines } = await render([
      {
        table: {
          body: {
            title: 'Countries',
            headers: ['Country', 'Rate'],
            rows: [['France', '67%']],
          },
        },
      },
    ] as Content[])

    expect(lines).toEqual(['Countries', 'Country', 'Rate', 'France', '67%'])
  })

  it('should accept header objects and options', async () => {
    const { lines } = await render([
      {
        table: {
          options: { width: 200 },
          body: {
            headers: [
              { label: 'Name', property: 'name', headerColor: '#FF0000' },
              { label: 'Age', property: 'age', columnColor: '#00FF00' },
            ],
            datas: [{ name: 'Ana', age: '30' }],
          },
        },
      },
    ] as Content[])

    expect(lines).toEqual(['Name', 'Age', 'Ana', '30'])
  })

  it('should ignore a table without body', async () => {
    const { lines } = await render([{ table: {} }, 'end'] as Content[])

    expect(lines).toEqual(['end'])
  })
})

describe('Render - form', () => {
  it('should create each type of field', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { file } = await render([
      {
        form: [
          { name: 'a-text', type: 'text', options: { value: 'typed' } },
          { name: 'a-combo', type: 'combo', options: { select: ['x', 'y'] } },
          { name: 'a-list', type: 'list', options: { select: ['x', 'y'] } },
          {
            name: 'a-button',
            type: 'button',
            options: {
              label: 'Go',
              width: 50,
              height: 30,
              backgroundColor: '#FF0000',
            },
          },
          { name: 'no-options', type: 'text' },
        ],
      },
    ])

    for (const name of [
      'a-text',
      'a-combo',
      'a-list',
      'a-button',
      'no-options',
    ])
      expect(file).toContain(`/T (${name})`)

    expect(file.match(/\/FT \/Tx/g)).toHaveLength(2)
    expect(file.match(/\/FT \/Ch/g)).toHaveLength(2)
    expect(file.match(/\/FT \/Btn/g)).toHaveLength(1)
    expect(file).toContain('/V (typed)')
    expect(file).toContain('/BG [1 0 0]')
    expect(warn).toHaveBeenCalledOnce()
  })

  it('should ignore an empty form', async () => {
    expect((await render([{ form: [] }, 'end'])).file).not.toContain(
      '/AcroForm',
    )
  })
})
