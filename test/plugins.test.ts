// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { PDFEasy } from '../src/index'
import { pageHandler, setBackground } from '../src/plugins'
import type { PluginPageTextOptions } from '../src/types'
import { PNG, render } from './helpers'

describe('Plugins - page', () => {
  it('should number every page', async () => {
    const { lines } = await render(['a', { pageBreak: {} }, 'b'], {
      plugins: [
        {
          page: [
            ({ Text }, _page, current, total) =>
              Text(`${current}/${total}`, {}, { x: 300, y: 750 }),
          ],
        },
      ],
    })

    expect(lines).toHaveLength(4)
    expect(lines).toEqual(expect.arrayContaining(['a', 'b', '1/2', '2/2']))
  })

  const place = async (options: PluginPageTextOptions) => {
    const { texts } = await render(['a'], {
      plugins: [{ page: [({ Text }) => Text('anchored', {}, options)] }],
    })

    return texts.find(({ text }) => text === 'anchored')!
  }

  it('should anchor horizontally', async () => {
    const x = async (widthAnchor?: 'left' | 'center' | 'right') =>
      (await place({ x: 300, y: 300, widthAnchor })).x

    const [left, center, right] = [
      await x('left'),
      await x('center'),
      await x('right'),
    ]

    expect(right).toBe(300)
    expect(center - left).toBeCloseTo(right - center, 1)
    expect(center).toBeLessThan(right)
    expect(await x()).toBe(center)
  })

  it('should anchor vertically', async () => {
    const y = async (heightAnchor?: 'top' | 'center' | 'bottom') =>
      (await place({ x: 300, y: 300, heightAnchor })).y

    const [top, center, bottom] = [
      await y('top'),
      await y('center'),
      await y('bottom'),
    ]

    // PDF coordinates grow upwards.
    expect(top).toBeGreaterThan(center)
    expect(top - center).toBeCloseTo(center - bottom, 1)
    expect(await y()).toBe(center)
  })

  it('should style the text and follow the cursor without x and y', async () => {
    const { texts } = await render(['a'], {
      plugins: [{ page: [({ Text }) => Text('styled', { fontSize: 30 }, {})] }],
    })

    expect(texts[1]).toMatchObject({ text: 'styled', size: 30, x: 72 })
    expect(texts[1].y).toBeLessThan(texts[0].y)
  })

  it('should draw images', async () => {
    const { images } = await render(['a'], {
      plugins: [
        {
          page: [
            ({ Image }) => Image('', {}, {}),
            ({ Image }) => Image(PNG, {}, {}),
            ({ Image }) => Image(PNG, { x: 5, y: 6, size: { width: 7 } }, {}),
          ],
        },
      ],
    })

    expect(images).toEqual([
      { width: 612, height: 792, x: 0, y: 0 },
      { width: 7, height: 7, x: 5, y: 6 },
    ])
  })

  it('should draw images with width and height together', async () => {
    const { images } = await render(['a'], {
      plugins: [
        {
          page: [
            ({ Image }) => Image(PNG, { size: { width: 7, height: 8 } }, {}),
          ],
        },
      ],
    })

    expect(images).toEqual([{ width: 7, height: 8, x: 0, y: 0 }])
  })

  it('should reject when a callback throws', () =>
    expect(
      render(['a'], {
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

  it('should reject without a document', () =>
    expect(pageHandler(new PDFEasy())).rejects.toBe('PDFKit not exists.'))
})

describe('Plugins - background', () => {
  it('should paint every page with a color', async () => {
    const { file } = await render(['a', { pageBreak: {} }, 'b'], {
      plugins: [{ background: () => '#FF0000', page: [] }],
    })

    expect(file.match(/0 0 612 792 re/g)).toHaveLength(2)
  })

  it('should draw an image behind the content', async () => {
    const { file, images } = await render(['a'], {
      plugins: [{ background: () => PNG, page: [] }],
    })

    expect(images).toEqual([{ width: 612, height: 792, x: 0, y: 0 }])
    expect(file.indexOf('/I1 Do')).toBeLessThan(file.indexOf('] TJ'))
  })

  it('should allow skipping a page', async () => {
    const background = vi.fn(() => false as const)
    const { file } = await render(['a'], {
      plugins: [{ background, page: [] }],
    })

    expect(background).toHaveBeenCalledOnce()
    expect(file).not.toContain('0 0 612 792 re')
  })

  it('should do nothing without a document', () =>
    expect(setBackground(new PDFEasy(), PNG)).resolves.toBeUndefined())
})

describe('Plugins - hooks', () => {
  it('should run around the pipeline', async () => {
    const calls: string[] = []

    await render(['a'], {
      plugins: [
        {
          onBefore: () => calls.push('before'),
          page: [() => void calls.push('page')],
          onAfter: () => calls.push('after'),
        },
      ],
    })

    expect(calls).toEqual(['before', 'page', 'after'])
  })
})
