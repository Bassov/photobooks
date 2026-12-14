import { describe, expect, it } from 'vitest'
import { applyBookOp } from './ops/applyBookOp'
import {
  bookPageNumberPosition,
  pageNumberPosition,
  setPageNumbering,
  setParentPageNumbers,
  type PageNumberPosition,
} from './pageNumbers'
import { parseBook, serializeBook } from './parse'
import type { Book, ParentSpread } from './schema'
import { makeBook, makeSpread } from './testing/fixtures'

const A5 = { trim: { widthMm: 148, heightMm: 210 }, safeMarginMm: 5 }

function master(id: string): ParentSpread {
  return { id, name: `Master ${id}`, frames: [], guides: [] }
}

/** Three masters: pA (default) and pB show outer folios, pC shows inner. */
function threeMasters(extra: Partial<Book> = {}): Book {
  let book = makeBook({
    settings: A5,
    parents: [master('pA'), master('pB'), master('pC')],
    defaultParentId: 'pA',
    spreads: [makeSpread({ id: 's0' }), makeSpread({ id: 's1' })],
    ...extra,
  })
  book = setParentPageNumbers(book, 'pA', 'outer')
  book = setParentPageNumbers(book, 'pB', 'outer')
  return setParentPageNumbers(book, 'pC', 'inner')
}

function places(book: Book): (PageNumberPosition | null)[] {
  return (book.parents ?? []).map(pageNumberPosition)
}

function parent(book: Book, id: string): ParentSpread | undefined {
  return book.parents?.find((item) => item.id === id)
}

describe('bookPageNumberPosition', () => {
  it('reads the book place first', () => {
    const book = setPageNumbering(threeMasters(), {})
    expect(
      bookPageNumberPosition({
        ...book,
        pageNumbering: {
          start: 1,
          skipFirst: false,
          format: 'decimal',
          position: 'centre',
        },
      }),
    ).toBe('centre')
  })

  it('falls back to the default master place', () => {
    expect(
      bookPageNumberPosition(threeMasters({ defaultParentId: 'pA' })),
    ).toBe('outer')
    const onC = { ...threeMasters(), defaultParentId: 'pC' }
    expect(bookPageNumberPosition(onC)).toBe('inner')
  })

  it('is outer without a place, a default master, or its folios', () => {
    expect(bookPageNumberPosition(makeBook())).toBe('outer')
    const bare = makeBook({ parents: [master('pA')], defaultParentId: 'pA' })
    expect(bookPageNumberPosition(bare)).toBe('outer')
    const noDefault = { ...threeMasters(), defaultParentId: undefined }
    const inner = setParentPageNumbers(noDefault, 'pA', 'inner')
    expect(bookPageNumberPosition(inner)).toBe('outer')
    const gone = { ...inner, defaultParentId: 'missing' }
    expect(bookPageNumberPosition(gone)).toBe('outer')
  })
})

describe('setBookPageNumbers', () => {
  it('writes the place to the book and every master that shows folios', () => {
    const book = setParentPageNumbers(threeMasters(), 'pB', null)
    const next = applyBookOp(book, {
      type: 'setBookPageNumbers',
      position: 'centre',
    })
    expect(next.pageNumbering).toEqual({
      start: 1,
      skipFirst: false,
      format: 'decimal',
      position: 'centre',
    })
    expect(places(next)).toEqual(['centre', null, 'centre'])
    expect(parent(next, 'pB')).toBe(parent(book, 'pB'))
    expect(bookPageNumberPosition(next)).toBe('centre')
  })

  it('keeps the numbering it already had', () => {
    const book = setPageNumbering(threeMasters(), {
      start: 5,
      format: 'upper-roman',
    })
    const next = applyBookOp(book, {
      type: 'setBookPageNumbers',
      position: 'inner',
    })
    expect(next.pageNumbering).toEqual({
      start: 5,
      skipFirst: false,
      format: 'upper-roman',
      position: 'inner',
    })
    expect(setPageNumbering(next, { start: 7 }).pageNumbering).toEqual({
      start: 7,
      skipFirst: false,
      format: 'upper-roman',
      position: 'inner',
    })
  })

  it('show false hides the folios of every master', () => {
    const next = applyBookOp(threeMasters(), {
      type: 'setBookPageNumbers',
      show: false,
    })
    expect(places(next)).toEqual([null, null, null])
    expect(next.parents?.some((item) => 'pageNumbers' in item)).toBe(false)
    expect(next.pageNumbering).toBeUndefined()
  })

  it('show true adds folios at the book place; a master with its own place keeps it', () => {
    let book = threeMasters()
    book = setParentPageNumbers(book, 'pB', null)
    book = {
      ...book,
      pageNumbering: {
        start: 1,
        skipFirst: false,
        format: 'decimal',
        position: 'centre',
      },
    }
    const next = applyBookOp(book, { type: 'setBookPageNumbers', show: true })
    expect(places(next)).toEqual(['outer', 'centre', 'inner'])
    expect(parent(next, 'pA')).toBe(parent(book, 'pA'))
    expect(parent(next, 'pC')).toBe(parent(book, 'pC'))
  })

  it('show true without a book place uses the default master place', () => {
    let book = threeMasters()
    book = setParentPageNumbers(book, 'pA', 'inner')
    book = setParentPageNumbers(book, 'pB', null)
    const next = applyBookOp(book, { type: 'setBookPageNumbers', show: true })
    expect(places(next)).toEqual(['inner', 'inner', 'inner'])
  })

  it('show true with a place puts every master there', () => {
    const hidden = applyBookOp(threeMasters(), {
      type: 'setBookPageNumbers',
      show: false,
    })
    const next = applyBookOp(hidden, {
      type: 'setBookPageNumbers',
      show: true,
      position: 'inner',
    })
    expect(places(next)).toEqual(['inner', 'inner', 'inner'])
    expect(next.pageNumbering?.position).toBe('inner')
  })

  it('show false with a place stores the place and hides every master', () => {
    const next = applyBookOp(threeMasters(), {
      type: 'setBookPageNumbers',
      show: false,
      position: 'centre',
    })
    expect(places(next)).toEqual([null, null, null])
    expect(next.pageNumbering?.position).toBe('centre')
  })

  it('without masters stores only the book place, as the inspector edits only numbering there', () => {
    const book = makeBook({ settings: A5 })
    expect(applyBookOp(book, { type: 'setBookPageNumbers', show: true })).toBe(
      book,
    )
    expect(applyBookOp(book, { type: 'setBookPageNumbers', show: false })).toBe(
      book,
    )
    const placed = applyBookOp(book, {
      type: 'setBookPageNumbers',
      show: true,
      position: 'inner',
    })
    expect(placed.parents).toBeUndefined()
    expect(placed.spreads).toBe(book.spreads)
    expect(placed.pageNumbering?.position).toBe('inner')
  })

  it('leaves the book when nothing changes', () => {
    const book = threeMasters()
    expect(applyBookOp(book, { type: 'setBookPageNumbers' })).toBe(book)
    expect(applyBookOp(book, { type: 'setBookPageNumbers', show: true })).toBe(
      book,
    )
    const placed = applyBookOp(book, {
      type: 'setBookPageNumbers',
      position: 'outer',
    })
    expect(
      applyBookOp(placed, { type: 'setBookPageNumbers', position: 'outer' }),
    ).toBe(placed)
    const hidden = applyBookOp(book, {
      type: 'setBookPageNumbers',
      show: false,
    })
    expect(
      applyBookOp(hidden, { type: 'setBookPageNumbers', show: false }),
    ).toBe(hidden)
  })
})

/** A book file opened and saved again, as the store does. */
function reSaved(json: string): string {
  const loaded = parseBook(JSON.parse(json))
  if (!loaded.ok) {
    throw new Error(loaded.code)
  }
  return JSON.stringify(serializeBook(loaded.book))
}

describe('R4: a book without a page-number place', () => {
  it('loads and saves byte-identical, with no place written', () => {
    const book = setPageNumbering(threeMasters(), { start: 3 })
    const json = reSaved(JSON.stringify(serializeBook(book)))
    expect(json).toContain('"pageNumbering":{"start":3')
    expect(json).not.toContain('"position"')
    expect(reSaved(json)).toBe(json)
  })

  it('a master with its own place keeps it after load', () => {
    const json = reSaved(JSON.stringify(serializeBook(threeMasters())))
    const loaded = parseBook(JSON.parse(json))
    expect(loaded.ok && places(loaded.book)).toEqual([
      'outer',
      'outer',
      'inner',
    ])
  })

  it('keeps a written place through a save', () => {
    const book = applyBookOp(threeMasters(), {
      type: 'setBookPageNumbers',
      position: 'centre',
    })
    const loaded = parseBook(JSON.parse(reSaved(JSON.stringify(book))))
    expect(loaded.ok && loaded.book.pageNumbering?.position).toBe('centre')
  })

  it('refuses an unknown place', () => {
    const book = {
      ...threeMasters(),
      pageNumbering: {
        start: 1,
        skipFirst: false,
        format: 'decimal',
        position: 'left',
      },
    }
    expect(parseBook(JSON.parse(JSON.stringify(book))).ok).toBe(false)
  })
})
