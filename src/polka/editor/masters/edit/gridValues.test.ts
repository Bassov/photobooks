import { describe, expect, it } from 'vitest'
import { applyBookOp, type Book, type BookOp } from '../../../../core'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { sameShown } from '../../design/grid/gridValues'
import { gridOp, masterGrid } from './gridValues'

const run = (book: Book, ...ops: BookOp[]) => ops.reduce(applyBookOp, book)

const seed = (...ops: BookOp[]) =>
  run(
    makeBook({ spreads: [makeSpread({ id: 's1', frames: [] })] }),
    { type: 'addParent', id: 'parent-1', letter: true },
    { type: 'addParent', id: 'parent-2', name: 'Chapter', letter: true },
    ...ops,
  )

const need = <T>(v: T | null | undefined): T => {
  if (v === null || v === undefined) throw new Error('missing')
  return v
}

describe('masterGrid', () => {
  it('is null for a master the book does not have', () => {
    expect(masterGrid(seed(), 'parent-9')).toBeNull()
  })

  it("names the master's letter, so writes go to its id", () => {
    const { panel } = need(masterGrid(seed(), 'parent-2'))
    expect(panel.spreadId).toBe('parent-2')
    expect(panel.master).toBe('B')
    expect(panel.source).toBe('custom')
    expect(panel.background).toBe(-1)
    expect(panel.differs.size).toBe(0)
    expect(gridOp(panel, 'cols', 5, false)).toEqual({
      type: 'setSpreadGrid',
      spreadId: 'parent-2',
      patch: { columns: 5 },
    })
  })

  it("shows the master's own fields over the book's", () => {
    const book = seed({
      type: 'setSpreadGrid',
      spreadId: 'parent-1',
      patch: { columns: 7, top: 20 },
    })
    const { panel, grid } = need(masterGrid(book, 'parent-1'))
    expect(panel.values.cols).toBe(7)
    expect(panel.values.top).toBe(20)
    expect(grid.cols).toBe(7)
    expect(grid.margins.top).toBe(20)
    expect([...panel.own].sort()).toEqual(['columns', 'top'])
    expect(panel.equalMargins).toBe(false)
    expect(need(masterGrid(book, 'parent-2')).panel.own.size).toBe(0)
  })

  it('reads the margins as one number when all four agree', () => {
    const book = seed({
      type: 'setSpreadGrid',
      spreadId: 'parent-1',
      patch: { top: 9, bottom: 9, inside: 9, outside: 9 },
    })
    expect(need(masterGrid(book, 'parent-1')).panel.equalMargins).toBe(true)
  })
})

describe('gridOp', () => {
  const { panel } = need(masterGrid(seed(), 'parent-1'))

  it('stores nothing outside the kit range', () => {
    expect(gridOp(panel, 'cols', 0, false)).toBeNull()
    expect(gridOp(panel, 'cols', 13, false)).toBeNull()
    expect(gridOp(panel, 'top', 101, false)).toBeNull()
    expect(gridOp(panel, 'gutter', -1, false)).toBeNull()
    expect(gridOp(panel, 'gutter', Number.NaN, false)).toBeNull()
  })

  it('takes the range ends', () => {
    expect(gridOp(panel, 'cols', 1, false)).not.toBeNull()
    expect(gridOp(panel, 'cols', 12, false)).not.toBeNull()
    expect(gridOp(panel, 'top', 0, false)).not.toBeNull()
    expect(gridOp(panel, 'top', 100, false)).not.toBeNull()
  })

  it('a margin with Same on all sides sets all four', () => {
    expect(gridOp(panel, 'top', 20, true)).toEqual({
      type: 'setSpreadGrid',
      spreadId: 'parent-1',
      patch: { top: 20, bottom: 20, inside: 20, outside: 20 },
    })
  })
})

describe('sameShown', () => {
  it('is on for equal margins unless held off', () => {
    const base = need(masterGrid(seed(), 'parent-1')).panel
    const equal = { ...base, equalMargins: true }
    const apart = { ...base, equalMargins: false }
    expect(sameShown(equal, false)).toBe(true)
    expect(sameShown(equal, true)).toBe(false)
    expect(sameShown(apart, false)).toBe(false)
  })
})
