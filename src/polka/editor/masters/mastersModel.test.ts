import { describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../core'
import { makeBook, makeSpread } from '../../../core/testing/fixtures'
import {
  defaultLetter,
  lookOf,
  masterGrid,
  masterName,
  masterOf,
  parentOfLetter,
  rowMasters,
  spreadMmOf,
  usedPages,
} from './mastersModel'

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

/** Four spreads; masters A (default, the engine's name), B `Chapter` on spreads 2 and 3, C with none. */
function threeMasters(): Book {
  const book = run(
    makeBook({
      spreads: ['s1', 's2', 's3', 's4'].map((id) =>
        makeSpread({ id, frames: [] }),
      ),
      settings: { trim: { widthMm: 200, heightMm: 150 } },
    }),
    { type: 'addParent', id: 'parent-1' },
    { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
    { type: 'addParent', id: 'parent-3', name: 'Untitled', letter: true },
    { type: 'setDefaultParent', parentId: 'parent-1' },
    { type: 'setSpreadParent', spreadId: 's2', parentId: 'parent-2' },
    { type: 'setSpreadParent', spreadId: 's3', parentId: 'parent-2' },
  )
  return book
}

describe('mastersModel', () => {
  it('reads the engine’s own name as Untitled and any other as stored', () => {
    const parents = threeMasters().parents ?? []
    const a = need(parents[0])
    const b = need(parents[1])
    expect(a.name).toBe('Master A')
    expect(masterName(a)).toBe('Untitled')
    expect(masterName(b)).toBe('Chapter')
    const named = (name: string) => masterName({ ...b, name })
    expect(named('Master AB')).toBe('Untitled')
    expect(named('Master of light')).toBe('Master of light')
    expect(named('Master Abc')).toBe('Master Abc')
    expect(named('The Master A')).toBe('The Master A')
    expect(named('Master 1')).toBe('Master 1')
  })

  it('lists the masters with letter, name, count, grid and numbers', () => {
    const book = run(threeMasters(), {
      type: 'setParentPageNumbers',
      parentId: 'parent-2',
      position: 'outer',
    })
    const rows = rowMasters(book)
    expect(rows.map((m) => [m.letter, m.name, m.used, m.numbers])).toEqual([
      ['A', 'Untitled', 2, false],
      ['B', 'Chapter', 2, true],
      ['C', 'Untitled', 0, false],
    ])
    expect(rows[0]?.grid).toEqual({
      cols: 2,
      rows: 2,
      gutter: 5,
      rowGap: 5,
      margins: { top: 15, bottom: 15, inside: 15, outside: 15 },
    })
  })

  it('takes the master’s own grid fields over the book’s', () => {
    const book = threeMasters()
    const b = need(book.parents?.[1])
    const grid = masterGrid(
      {
        ...book,
        parents: [{ ...b, layoutGrid: { columns: 4, margins: { top: 30 } } }],
      },
      { ...b, layoutGrid: { columns: 4, margins: { top: 30 } } },
    )
    expect(grid.cols).toBe(4)
    expect(grid.margins.top).toBe(30)
    expect(grid.margins.bottom).toBe(15)
  })

  it('names the default, the master of a spread and the pages that take one', () => {
    const book = threeMasters()
    expect(defaultLetter(book)).toBe('A')
    expect(defaultLetter({ ...book, defaultParentId: undefined })).toBe('')
    const spreads = book.spreads
    expect(spreads.map((s) => masterOf(book, s))).toEqual(['A', 'B', 'B', 'A'])
    expect(masterOf(book, { ...need(spreads[0]), parentId: null })).toBeNull()
    expect(usedPages(book, 'parent-2')).toEqual(['2–3', '4–5'])
    expect(usedPages(book, 'parent-1')).toEqual(['1', '6'])
    expect(usedPages(book, 'parent-3')).toEqual([])
  })

  it('finds a master by its letter', () => {
    const book = threeMasters()
    expect(parentOfLetter(book, 'B')?.id).toBe('parent-2')
    expect(parentOfLetter(book, 'Z')).toBeUndefined()
    expect(parentOfLetter(makeBook(), 'A')).toBeUndefined()
  })

  it('names no default and counts no page in a book with no masters or a spread on None', () => {
    const none = makeBook()
    expect(defaultLetter(none)).toBe('')
    expect(rowMasters(none)).toEqual([])
    const book = run(threeMasters(), {
      type: 'setSpreadParent',
      spreadId: 's1',
      parentId: null,
    })
    expect(usedPages(book, 'parent-1')).toEqual(['6'])
  })

  it('measures the spread as a pair of trim pages', () => {
    expect(spreadMmOf(threeMasters())).toEqual({ w: 400, h: 150 })
  })

  it('draws a master’s paper by its grid and numbers, the book’s grid when it has none', () => {
    const book = threeMasters()
    const a = need(rowMasters(book)[0])
    expect(lookOf(book, a)).toEqual({ grid: a.grid, numbers: false })
    expect(lookOf(book, { letter: 'D', name: 'x', used: 0 })).toEqual({
      grid: a.grid,
      numbers: false,
    })
    expect(lookOf(book, { ...a, numbers: true }).numbers).toBe(true)
  })
})
