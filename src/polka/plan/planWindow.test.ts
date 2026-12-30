import { describe, expect, it } from 'vitest'
import { planWindow, warmRange } from './planWindow'

describe('warmRange (book-pictures-stay)', () => {
  it('reaches as many cells again on each side of the drawn ones', () => {
    expect(warmRange({ start: 40, end: 60 }, 103)).toEqual({
      start: 20,
      end: 80,
    })
  })

  it('stays within the plan', () => {
    expect(warmRange({ start: 0, end: 20 }, 103)).toEqual({ start: 0, end: 40 })
    expect(warmRange({ start: 85, end: 103 }, 103)).toEqual({
      start: 67,
      end: 103,
    })
  })

  it('nothing drawn: nothing warmed', () => {
    expect(warmRange({ start: 0, end: 0 }, 103)).toEqual({ start: 0, end: 0 })
  })
})

/** A 100-spread book with endpapers: cover, 2 endpapers, 100 spreads. */
const CELLS = 103
const COLUMNS = 5
const ROW = 200
const GAP = 24
const STRIDE = ROW + GAP
const VIEW = 600
const ROWS = Math.ceil(CELLS / COLUMNS)

function at(scrollTop: number) {
  return planWindow({
    count: CELLS,
    columns: COLUMNS,
    rowPx: ROW,
    gapPx: GAP,
    scrollTop,
    viewportPx: VIEW,
  })
}

describe('planWindow', () => {
  it('at the top draws the rows in view and one below', () => {
    // Rows 0, 1, 2 meet [0, 600); row 3 is the one below.
    expect(at(0)).toEqual({
      rows: ROWS,
      firstRow: 0,
      endRow: 4,
      start: 0,
      end: 20,
    })
  })

  it('in the middle draws one row above and one below the rows in view', () => {
    // [10·224, 10·224 + 600) meets rows 10, 11, 12.
    expect(at(10 * STRIDE)).toEqual({
      rows: ROWS,
      firstRow: 9,
      endRow: 14,
      start: 45,
      end: 70,
    })
  })

  it('at the bottom draws the last rows and the short last row', () => {
    const total = ROWS * STRIDE - GAP
    const w = at(total - VIEW)
    expect(w.endRow).toBe(ROWS)
    expect(w.end).toBe(CELLS)
    // [4080, 4680) meets rows 18, 19, 20; row 17 is the one above.
    expect(w.firstRow).toBe(17)
    expect(w.start).toBe(85)
  })

  it('does not count a row whose bottom edge only reaches the gap', () => {
    // scrollTop inside the gap under row 0: row 0 is not in view, so row 0 is the one above.
    const w = at(ROW + 1)
    expect(w.firstRow).toBe(0)
    expect(at(STRIDE + ROW + 1).firstRow).toBe(1)
  })

  it('draws nothing for an empty plan or a row with no height', () => {
    const empty = { rows: 0, firstRow: 0, endRow: 0, start: 0, end: 0 }
    expect(
      planWindow({
        count: 0,
        columns: 5,
        rowPx: ROW,
        gapPx: GAP,
        scrollTop: 0,
        viewportPx: VIEW,
      }),
    ).toEqual(empty)
    expect(
      planWindow({
        count: 10,
        columns: 5,
        rowPx: 0,
        gapPx: GAP,
        scrollTop: 0,
        viewportPx: VIEW,
      }),
    ).toEqual(empty)
    expect(
      planWindow({
        count: 10,
        columns: 5,
        rowPx: Number.NaN,
        gapPx: GAP,
        scrollTop: 0,
        viewportPx: VIEW,
      }),
    ).toEqual(empty)
  })

  it('reads bad columns, gap, scroll and viewport as safe values', () => {
    expect(
      planWindow({
        count: 3,
        columns: 0,
        rowPx: 100,
        gapPx: Number.NaN,
        scrollTop: Number.POSITIVE_INFINITY,
        viewportPx: -5,
      }),
    ).toEqual({ rows: 3, firstRow: 0, endRow: 1, start: 0, end: 1 })
  })

  it('past the end keeps the last row drawn', () => {
    expect(at(100_000)).toEqual({
      rows: ROWS,
      firstRow: ROWS - 1,
      endRow: ROWS,
      start: (ROWS - 1) * COLUMNS,
      end: CELLS,
    })
  })

  it('floors fractional counts and columns', () => {
    expect(
      planWindow({
        count: 7.9,
        columns: 2.5,
        rowPx: 100,
        gapPx: 0,
        scrollTop: 0,
        viewportPx: 100,
      }),
    ).toEqual({ rows: 4, firstRow: 0, endRow: 2, start: 0, end: 4 })
  })
})
