// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  resolveColor,
  resolveFontFamily,
  resolveFontName,
  resolveRunnerOptions,
} from '../src/resolvers'
import { HEXToCMYK } from '../src/schemas'
import type { FontKey, RunOptions } from '../src/types'
import { pageSizes, regex } from '../src/utils'

describe('Resolvers - run options', () => {
  it('should default to server mode in Node', () => {
    expect(resolveRunnerOptions({})).toEqual({
      type: 'server',
      clientEmit: 'blob',
      serverPath: '/',
      colorSchema: 'RGB',
      cwd: process.cwd(),
    })
  })

  it('should detect the environment with auto', () => {
    expect(resolveRunnerOptions({ type: 'auto' }).type).toBe('server')
  })

  it('should keep the given options', () => {
    const options: RunOptions = {
      type: 'client',
      clientEmit: 'save',
      serverPath: '/out',
      colorSchema: 'CMYK',
      cwd: '/home',
    }

    expect(resolveRunnerOptions(options)).toEqual(options)
  })
})

describe('Resolvers - fonts', () => {
  it.each([
    ['Times-Roman', {}, 'Times-Roman'],
    ['Times-Roman', { bold: true }, 'Times-Bold'],
    ['Times-Roman', { italic: true }, 'Times-Italic'],
    ['Times-Roman', { bold: true, italic: true }, 'Times-BoldItalic'],
    ['Courier', { bold: true }, 'Courier-Bold'],
    ['Courier', { italic: true }, 'Courier-Oblique'],
    ['Courier', { bold: true, italic: true }, 'Courier-BoldOblique'],
    ['Symbol', { bold: true }, 'Symbol'],
    ['ZapfDingbats', { italic: true }, 'ZapfDingbats'],
  ])('should resolve %s with %o to %s', (font, style, expected) => {
    expect(resolveFontFamily(font, style)).toBe(expected)
  })

  it.each([
    ['normal', 'Roboto', {}],
    ['bold', 'Roboto-Bold', { bold: true }],
    ['italic', 'Roboto-Oblique', { italic: true }],
    ['bolditalic', 'Roboto-BoldOblique', { bold: true, italic: true }],
  ])(
    'should register the %s variant with the name used to find it',
    (key, expected, style) => {
      expect(resolveFontName('Roboto', key as FontKey)).toBe(expected)
      expect(resolveFontFamily('Roboto', style)).toBe(expected)
    },
  )

  it('should fall back to the plain name', () => {
    expect(resolveFontName('Roboto', 'thin' as FontKey)).toBe('Roboto')
  })
})

describe('Colors', () => {
  it.each([
    ['#000000', [0, 0, 0, 100]],
    ['#FFFFFF', [0, 0, 0, 0]],
    ['#FF0000', [0, 100, 100, 0]],
    ['00FF00', [100, 0, 100, 0]],
    ['#808080', [0, 0, 0, 50]],
  ])('should convert %s to CMYK', (hex, cmyk) => {
    expect(HEXToCMYK(hex)).toEqual(cmyk)
  })

  it('should keep what is not a 6 digit hex', () => {
    expect(HEXToCMYK('black')).toBe('black')
    expect(HEXToCMYK([1, 2, 3, 4])).toEqual([1, 2, 3, 4])
  })

  it('should only convert in the CMYK schema', () => {
    const run = resolveRunnerOptions({})

    expect(resolveColor('#FF0000', run)).toBe('#FF0000')
    expect(resolveColor('#FF0000', null)).toBe('#FF0000')
    expect(resolveColor('#FF0000', { ...run, colorSchema: 'CMYK' })).toEqual([
      0, 100, 100, 0,
    ])
  })
})

describe('Utils', () => {
  it('should match urls, base64 and hex colors', () => {
    expect(regex().http('https://link')).toBeTruthy()
    expect(regex().http('fonts/a.ttf')).toBeNull()
    expect(regex().base64('YWJj')).toBeTruthy()
    expect(regex().base64('https://link')).toBeNull()
    expect(regex().hex('#abc')).toBeTruthy()
    expect(regex().hex('#abcd')).toBeNull()
  })

  it('should return the expressions without an argument', () => {
    expect(regex().http()).toBeInstanceOf(RegExp)
    expect(regex().base64()).toBeInstanceOf(RegExp)
  })

  it('should list page sizes in points', () => {
    expect(pageSizes().A4).toEqual([595.28, 841.89])
  })
})
