import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  PDF_OPTIONS_DEFAULT,
  PDF_OPTIONS_KEY,
  readPdfOptions,
  writePdfOptions,
  type PdfOptions,
} from './pdfOptions'

const booklet: PdfOptions = { layout: '4up', bleed: false, open: true }

function memoryStorage(initial?: string) {
  const items = new Map<string, string>()
  if (initial !== undefined) {
    items.set(PDF_OPTIONS_KEY, initial)
  }
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value)
    },
    stored: () => JSON.parse(items.get(PDF_OPTIONS_KEY) ?? 'null') as unknown,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

describe('pdfOptions', () => {
  it('U8: a book with nothing kept reads single, bleed on, closed', () => {
    expect(readPdfOptions('b1', memoryStorage())).toEqual({
      layout: 'single',
      bleed: true,
      open: false,
    })
    expect(readPdfOptions('b1')).toBe(PDF_OPTIONS_DEFAULT)
  })

  it('keeps the written book even before the library lists it', () => {
    const storage = memoryStorage()

    writePdfOptions('new', booklet, [], storage)

    expect(storage.stored()).toEqual({ new: booklet })
  })

  it('U8: writes and reads back one book, other books keep the default', () => {
    const storage = memoryStorage()

    writePdfOptions('b1', booklet, ['b1', 'b2'], storage)

    expect(readPdfOptions('b1', storage)).toEqual(booklet)
    expect(readPdfOptions('b2', storage)).toEqual(PDF_OPTIONS_DEFAULT)
    expect(storage.stored()).toEqual({ b1: booklet })
  })

  it('U8: another book is kept beside, a removed book is dropped at the next write', () => {
    const storage = memoryStorage()
    const twoUp: PdfOptions = { layout: '2up', bleed: true, open: false }
    writePdfOptions('b1', booklet, ['b1', 'b2', 'b3'], storage)
    writePdfOptions('b3', twoUp, ['b1', 'b2', 'b3'], storage)
    expect(storage.stored()).toEqual({ b1: booklet, b3: twoUp })

    writePdfOptions('b2', twoUp, ['b2', 'b3'], storage)

    expect(storage.stored()).toEqual({ b2: twoUp, b3: twoUp })
    expect(readPdfOptions('b1', storage)).toEqual(PDF_OPTIONS_DEFAULT)
  })

  it('U8: broken JSON reads as the default and is replaced at the next write', () => {
    const storage = memoryStorage('{not json')

    expect(readPdfOptions('b1', storage)).toEqual(PDF_OPTIONS_DEFAULT)
    writePdfOptions('b1', booklet, ['b1'], storage)
    expect(storage.stored()).toEqual({ b1: booklet })
  })

  it.each([
    ['null', 'null'],
    ['a list', '[1]'],
    ['a string', '"x"'],
  ])('a stored %s reads as the default', (_name, raw) => {
    expect(readPdfOptions('0', memoryStorage(raw))).toEqual(PDF_OPTIONS_DEFAULT)
  })

  it.each([
    ['an unknown layout', { layout: '8up', bleed: true, open: false }],
    ['a string bleed', { layout: 'single', bleed: 'yes', open: false }],
    ['no open', { layout: 'single', bleed: true }],
    ['null', null],
    ['a number', 3],
  ])('an entry with %s reads as the default', (_name, entry) => {
    const storage = memoryStorage(JSON.stringify({ b1: entry, b2: booklet }))

    expect(readPdfOptions('b1', storage)).toEqual(PDF_OPTIONS_DEFAULT)
    expect(readPdfOptions('b2', storage)).toEqual(booklet)
  })

  it('keeps only the three fields of an entry', () => {
    const storage = memoryStorage(
      JSON.stringify({ b1: { ...booklet, extra: 1 } }),
    )

    expect(readPdfOptions('b1', storage)).toStrictEqual(booklet)
  })

  it('blocked storage reads as the default and a write does not throw', () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }

    expect(readPdfOptions('b1', storage)).toEqual(PDF_OPTIONS_DEFAULT)
    expect(() => {
      writePdfOptions('b1', booklet, ['b1'], storage)
    }).not.toThrow()
  })

  it('uses window.localStorage by default', () => {
    writePdfOptions('b1', booklet, ['b1'])

    expect(
      JSON.parse(window.localStorage.getItem(PDF_OPTIONS_KEY) ?? 'null'),
    ).toEqual({ b1: booklet })
    expect(readPdfOptions('b1')).toEqual(booklet)
  })

  it('a window whose localStorage throws reads as the default', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('SecurityError')
    })

    expect(readPdfOptions('b1')).toEqual(PDF_OPTIONS_DEFAULT)
    expect(() => {
      writePdfOptions('b1', booklet, ['b1'])
    }).not.toThrow()
  })
})
