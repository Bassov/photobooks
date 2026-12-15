import { describe, expect, it } from 'vitest'
import {
  applyBookOp,
  bookPrintProfile,
  genericPrintProfile,
  printIssues,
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
  shopsOf,
  sizeOf,
  takenOf,
  valueOf,
  type Pinned,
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

/** The book's value with its profile resolved from the library's `customs` and its `printIssues`. */
const read = (
  b: Book,
  customs: readonly PrintProfile[] = [],
  pinned: Pinned | null = null,
) => valueOf(b, bookPrintProfile(b, customs), printIssues(b, customs), pinned)

/** The change written as ops onto the book, read again. */
function roundTrip(
  from: Book,
  change: (v: BookSettingsValue) => BookSettingsValue,
  customs: readonly PrintProfile[] = [],
) {
  const value = read(from, customs)
  const next = change(value)
  const ops = opsOf(value, next, customs)
  const after = ops.reduce(applyBookOp, from)
  return { ops, next, after, read: read(after, customs, pinnedOf(next)) }
}

/** Lulu's numbers as a shop of the library's own (the kit's `LULU`), its name with a middot. */
const lulu: PrintProfile = {
  ...generic,
  id: 'custom-lulu',
  name: 'Lulu · Photo book',
  basedOn: generic.name,
  trimMinMm: 152,
  trimMaxMm: 305,
  bleedMinMm: 3.175,
  bleedMaxMm: 3.175,
  safeMarginMm: 12.7,
  pageCount: { min: 24, step: 2, max: 240 },
}

/** A book with a master showing its numbers outside, from 1, decimal, page 1 not numbered. */
const numbered = (): Book =>
  applyBookOp(
    {
      ...book(280, 210, 6),
      parents: [
        { id: 'pA', name: 'Master A', frames: [], guides: [] },
        { id: 'pB', name: 'Master B', frames: [], guides: [] },
      ],
      defaultParentId: 'pA',
    },
    { type: 'setParentPageNumbers', parentId: 'pA', position: 'outer' },
  )

describe('valueOf', () => {
  it('reads the page in whole mm, its named size and turn, pages, endpapers, shop and cover', () => {
    // 56 spreads: page 1, 54 inner spreads, the last page
    const v = read(book(296.6, 210.2, 56, false))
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
    expect(read(book(148, 210))).toMatchObject({
      size: 'a5',
      orientation: 'portrait',
    })
    expect(read(book(200, 200))).toMatchObject({
      size: 'square-20',
      orientation: 'portrait',
    })
    expect(read(book(280, 210))).toMatchObject({
      size: 'custom',
      orientation: 'landscape',
    })
  })

  it('reads Custom while a typed W × H still holds, even on a named size', () => {
    const b = book(210, 297)
    expect(read(b, [], { w: 210, h: 297 }).size).toBe('custom')
    expect(read(b, [], { w: 211, h: 297 }).size).toBe('a4')
    expect(read(b, [], { w: 210, h: 298 }).size).toBe('a4')
    expect(valueOf(b, generic, []).size).toBe('a4')
  })

  it('reads page numbers: Show on when any master shows them, the book’s place, start, format, first page', () => {
    expect(read(book(280, 210)).numbers).toEqual({
      show: false,
      position: 'outer',
      start: 1,
      format: 'arabic',
      skipFirst: false,
    })
    expect(read(numbered()).numbers.show).toBe(true)
    const kept: Book = {
      ...numbered(),
      pageNumbering: {
        start: 7,
        skipFirst: true,
        format: 'upper-roman',
        position: 'inner',
      },
    }
    expect(read(kept).numbers).toEqual({
      show: true,
      position: 'inner',
      start: 7,
      format: 'roman-caps',
      skipFirst: true,
    })
    expect(
      read({
        ...kept,
        pageNumbering: { start: 7, skipFirst: true, format: 'lower-roman' },
      }).numbers.format,
    ).toBe('roman')
  })

  it('reads the book’s own bleed and the shop it names, also one the library does not hold', () => {
    const wide = makeBook({ settings: { bleedMm: 12 } })
    expect(read(wide)).toMatchObject({ shop: generic.id, bleed: 12 })
    const gone = makeBook({ printProfile: { id: 'gone', overrides: {} } })
    expect(read(gone).shop).toBe('gone')
    const own = makeBook({ printProfile: { id: lulu.id, overrides: {} } })
    expect(read(own, [lulu]).shop).toBe(lulu.id)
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

  it('Show off keeps the place, start, format and first page; on brings them back', () => {
    const from: Book = {
      ...numbered(),
      pageNumbering: {
        start: 3,
        skipFirst: true,
        format: 'lower-roman',
        position: 'inner',
      },
    }
    const off = roundTrip(from, (v) => ({
      ...v,
      numbers: { ...v.numbers, show: false },
    }))
    expect(off.ops).toEqual([{ type: 'setBookPageNumbers', show: false }])
    expect(off.read.numbers).toEqual({
      show: false,
      position: 'inner',
      start: 3,
      format: 'roman',
      skipFirst: true,
    })
    const on = roundTrip(off.after, (v) => ({
      ...v,
      numbers: { ...v.numbers, show: true },
    }))
    expect(on.ops).toEqual([{ type: 'setBookPageNumbers', show: true }])
    expect(on.read.numbers).toEqual({ ...off.read.numbers, show: true })
  })

  it('Position, Start at, Format and Skip first page', () => {
    const { ops, read: back } = roundTrip(numbered(), (v) => ({
      ...v,
      numbers: {
        ...v.numbers,
        position: 'inner',
        start: 999,
        format: 'roman',
        skipFirst: true,
      },
    }))
    expect(ops).toEqual([
      { type: 'setBookPageNumbers', position: 'inner' },
      { type: 'setPageNumbering', patch: { start: 999 } },
      { type: 'setPageNumbering', patch: { format: 'lower-roman' } },
      { type: 'setPageNumbering', patch: { skipFirst: true } },
    ])
    expect(back.numbers).toEqual({
      show: true,
      position: 'inner',
      start: 999,
      format: 'roman',
      skipFirst: true,
    })
    const caps = roundTrip(numbered(), (v) => ({
      ...v,
      numbers: { ...v.numbers, format: 'roman-caps' },
    }))
    expect(caps.ops).toEqual([
      { type: 'setPageNumbering', patch: { format: 'upper-roman' } },
    ])
    expect(caps.read.numbers.format).toBe('roman-caps')
    const arabic = roundTrip(caps.after, (v) => ({
      ...v,
      numbers: { ...v.numbers, format: 'arabic', start: 1 },
    }))
    expect(arabic.read.numbers).toMatchObject({ format: 'arabic', start: 1 })
  })

  it('a shop picked takes its bleed; material and lamination are one op each', () => {
    const { ops, read: back } = roundTrip(
      book(280, 210),
      (v) => ({
        ...v,
        shop: lulu.id,
        bleed: 3.175,
        material: 'linen',
        lamination: 'soft-touch',
      }),
      [lulu],
    )
    expect(ops).toEqual([
      { type: 'setPrintProfile', id: lulu.id, customs: [lulu] },
      { type: 'setCoverStyle', patch: { material: 'linen' } },
      { type: 'setCoverStyle', patch: { finish: 'soft-touch' } },
    ])
    expect(back).toMatchObject({
      shop: lulu.id,
      bleed: 3.175,
      material: 'linen',
      lamination: 'soft-touch',
    })
  })
})

describe('pinnedOf', () => {
  it('keeps a Custom W × H only', () => {
    const v = read(book(280, 210))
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
    expect(pagesRange(own)).toEqual({ least: 20, most: 100, step: 4 })
  })
})

describe('shopsOf', () => {
  const names = (shops: readonly { name: string; own: boolean }[]) =>
    shops.map((s) => `${s.own ? 'own' : 'built'} ${s.name}`)

  it('built in, then the library’s own, names without a middot', () => {
    const b = book(280, 210)
    expect(names(shopsOf(b, generic, [lulu]))).toEqual([
      'built Generic',
      'own Lulu Photo book',
    ])
    expect(names(shopsOf(b, generic, []))).toEqual(['built Generic'])
  })

  it('the book’s own profile stands for its entry; a shop kept only in the book stays listed', () => {
    const b = makeBook({ settings: { bleedMm: 3 } })
    const overridden = { ...lulu, trimMaxMm: 400 }
    expect(shopsOf(b, overridden, [lulu])[1]?.side).toEqual({
      least: 152,
      most: 400,
    })
    expect(names(shopsOf(b, lulu, []))).toEqual([
      'built Generic',
      'own Lulu Photo book',
    ])
    expect(shopsOf(b, lulu, [])[1]?.bleed).toBe(3.175)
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
