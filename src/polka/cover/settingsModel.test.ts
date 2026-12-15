import { describe, expect, it } from 'vitest'
import {
  applyBookOp,
  genericPrintProfile,
  type Book,
  type PrintProfile,
} from '../../core'
import { largeBook, makeBook } from '../../core/testing/fixtures'
import { PAGE_SIZES, type BookSettingsValue } from '../kitCover'
import {
  opsOf,
  pagesRange,
  pinnedOf,
  shopOf,
  sizeOf,
  takenOf,
  valueOf,
} from './settingsModel'

const generic = genericPrintProfile()

const book = (
  widthMm: number,
  heightMm: number,
  spreads = 10,
  enabled = true,
): Book => {
  const base = largeBook(spreads, 4 * spreads)
  return makeBook({
    ...base,
    settings: {
      trim: { widthMm, heightMm },
      endpapers: { enabled, same: true },
    },
  })
}

/** The change written as ops onto the book, read again. */
function roundTrip(
  from: Book,
  change: (v: BookSettingsValue) => BookSettingsValue,
) {
  const value = valueOf(from, generic)
  const next = change(value)
  const ops = opsOf(value, next)
  const after = ops.reduce(applyBookOp, from)
  return { ops, next, read: valueOf(after, generic, pinnedOf(next)) }
}

describe('valueOf', () => {
  it('reads the page in whole mm, its named size and turn, pages, endpapers, shop and cover', () => {
    // 56 spreads: page 1, 54 inner spreads, the last page
    const v = valueOf(book(296.6, 210.2, 56, false), generic)
    expect(v).toMatchObject({
      size: 'a4',
      orientation: 'landscape',
      w: 297,
      h: 210,
      pages: 110,
      endpapers: false,
      shop: generic.id,
      bleed: 3,
      material: 'printed',
      lamination: 'matte',
    })
  })

  it('reads portrait for a tall page and a square one, custom for an unnamed size', () => {
    expect(valueOf(book(148, 210), generic)).toMatchObject({
      size: 'a5',
      orientation: 'portrait',
    })
    expect(valueOf(book(200, 200), generic)).toMatchObject({
      size: 'square-20',
      orientation: 'portrait',
    })
    expect(valueOf(book(280, 210), generic)).toMatchObject({
      size: 'custom',
      orientation: 'landscape',
    })
  })

  it('reads Custom while a typed W × H still holds, even on a named size', () => {
    const b = book(210, 297)
    expect(valueOf(b, generic, { w: 210, h: 297 }).size).toBe('custom')
    expect(valueOf(b, generic, { w: 211, h: 297 }).size).toBe('a4')
    expect(valueOf(b, generic, { w: 210, h: 298 }).size).toBe('a4')
  })
})

describe('sizeOf', () => {
  it('names each of the seven sizes either way round', () => {
    for (const { id, mm } of PAGE_SIZES) {
      if (!mm) continue
      expect(sizeOf(mm[0], mm[1])).toBe(id)
      expect(sizeOf(mm[1], mm[0])).toBe(id)
    }
    expect(sizeOf(105, 149)).toBe('custom')
  })
})

describe('opsOf: book → value → ops → book', () => {
  it('a named size the way the book is turned', () => {
    const { ops, read } = roundTrip(book(280, 210), (v) => ({
      ...v,
      size: 'a4',
      w: 297,
      h: 210,
    }))
    expect(ops).toEqual([{ type: 'setTrim', widthMm: 297, heightMm: 210 }])
    expect(read).toMatchObject({
      size: 'a4',
      orientation: 'landscape',
      w: 297,
      h: 210,
    })
  })

  it('a typed W makes Custom, also on a named size', () => {
    const { ops, read } = roundTrip(book(297, 210), (v) => ({
      ...v,
      size: 'custom',
      w: 300,
    }))
    expect(ops).toEqual([{ type: 'setTrim', widthMm: 300, heightMm: 210 }])
    expect(read).toMatchObject({ size: 'custom', w: 300, h: 210 })
    const same = roundTrip(book(210, 297), (v) => ({ ...v, size: 'custom' }))
    expect(same.ops).toEqual([])
    expect(same.read.size).toBe('custom')
  })

  it('a typed H alone', () => {
    const { ops, read } = roundTrip(book(280, 210), (v) => ({
      ...v,
      size: 'custom',
      h: 200,
    }))
    expect(ops).toEqual([{ type: 'setTrim', widthMm: 280, heightMm: 200 }])
    expect(read).toMatchObject({ size: 'custom', w: 280, h: 200 })
  })

  it('Orientation swaps the sides', () => {
    const { ops, read } = roundTrip(book(297, 210), (v) => ({
      ...v,
      orientation: 'portrait',
      w: v.h,
      h: v.w,
    }))
    expect(ops).toEqual([{ type: 'setTrim', widthMm: 210, heightMm: 297 }])
    expect(read).toMatchObject({ size: 'a4', orientation: 'portrait' })
  })

  it('pages and endpapers', () => {
    const { ops, read } = roundTrip(book(280, 210, 10), (v) => ({
      ...v,
      pages: 24,
      endpapers: false,
    }))
    expect(ops).toEqual([
      { type: 'setPageCount', pages: 24 },
      { type: 'setEndpapersEnabled', enabled: false },
    ])
    expect(read).toMatchObject({ pages: 24, endpapers: false })
    const on = roundTrip(book(280, 210, 10, false), (v) => ({
      ...v,
      endpapers: true,
    }))
    expect(on.ops).toEqual([{ type: 'setEndpapersEnabled', enabled: true }])
    expect(on.read.endpapers).toBe(true)
  })

  it('P37c fields write nothing', () => {
    const { ops } = roundTrip(book(280, 210), (v) => ({
      ...v,
      shop: 'other',
      material: 'linen',
      lamination: 'gloss',
      numbers: { ...v.numbers, show: false },
    }))
    expect(ops).toEqual([])
  })
})

describe('pinnedOf', () => {
  it('keeps a Custom W × H only', () => {
    const v = valueOf(book(280, 210), generic)
    expect(pinnedOf({ ...v, size: 'custom' })).toEqual({ w: 280, h: 210 })
    expect(pinnedOf({ ...v, size: 'a4' })).toBeNull()
  })
})

describe('shopOf and pagesRange', () => {
  it('turns the profile into the kit shop and the stepper range', () => {
    expect(shopOf(book(280, 210), generic)).toEqual({
      id: generic.id,
      name: generic.name,
      own: false,
      bleed: 3,
      safe: generic.safeMarginMm,
      pages: { least: generic.pageCount.min, most: generic.pageCount.max },
      side: { least: generic.trimMinMm, most: generic.trimMaxMm },
      spine: { kind: 'rule', base: 8, perPage: 0.2 },
    })
    expect(pagesRange(generic)).toEqual({ least: 20, most: 120, step: 2 })
  })

  it('a custom profile with a spine table is its own, in steps of four', () => {
    const own: PrintProfile = {
      ...generic,
      id: 'mine',
      basedOn: generic.name,
      bleedMinMm: 5,
      bleedMaxMm: 8,
      pageCount: { min: 24, step: 4, max: 100 },
      spine: {
        ...generic.spine,
        width: { kind: 'table', rows: [{ maxPages: 60, widthMm: 9 }] },
      },
    }
    // the book's 3 mm held inside the shop's 5–8, and 12 mm too
    expect(shopOf(book(280, 210), own)).toMatchObject({
      own: true,
      bleed: 5,
      pages: { least: 24, most: 100 },
      spine: { kind: 'table', rows: [{ upTo: 60, mm: 9 }] },
    })
    const wide = makeBook({ settings: { bleedMm: 12 } })
    expect(shopOf(wide, own).bleed).toBe(8)
    expect(valueOf(wide, own).bleed).toBe(8)
    expect(pagesRange(own)).toEqual({ least: 20, most: 100, step: 4 })
  })
})

describe('takenOf', () => {
  it('counts the spreads that went and the photos only they held', () => {
    const before = book(280, 210, 13)
    // 13 spreads are 24 pages; 20 pages are 11 spreads
    const after = applyBookOp(before, { type: 'setPageCount', pages: 20 })
    expect(takenOf(before, after)).toEqual({ spreads: 2, photos: 8 })
    expect(takenOf(after, before)).toEqual({ spreads: 0, photos: 0 })
  })

  it('a photo already in the tray is not counted again', () => {
    // 53 photos on 52 frames: the last is in the tray before
    const before = makeBook({ ...largeBook(13, 53) })
    const after = applyBookOp(before, { type: 'setPageCount', pages: 20 })
    expect(takenOf(before, after)).toEqual({ spreads: 2, photos: 8 })
  })
})
