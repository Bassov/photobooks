import { fc } from '@fast-check/vitest'
import { describe, expect, it } from 'vitest'
import { assertProperty } from '../../testFixtures/assertProperty.test-helpers'
import { planWindow } from './planWindow'

/** Rows whose box `[r·stride, r·stride + row)` meets `[top, top + view)`. */
function visibleRows(
  rows: number,
  row: number,
  gap: number,
  top: number,
  view: number,
): number[] {
  const out: number[] = []
  for (let r = 0; r < rows; r += 1) {
    const y = r * (row + gap)
    if (y < top + view && y + row > top) out.push(r)
  }
  return out
}

const input = fc.record({
  count: fc.integer({ min: 1, max: 130 }),
  columns: fc.integer({ min: 1, max: 8 }),
  rowPx: fc.integer({ min: 1, max: 400 }),
  gapPx: fc.integer({ min: 0, max: 60 }),
  scrollTop: fc.integer({ min: 0, max: 30_000 }),
  viewportPx: fc.integer({ min: 0, max: 2_000 }),
})

describe('planWindow (property)', () => {
  it('draws every visible row and at most the visible rows + 2', () => {
    return assertProperty(
      fc.property(input, (args) => {
        const w = planWindow(args)
        const rows = Math.ceil(args.count / args.columns)
        const visible = visibleRows(
          rows,
          args.rowPx,
          args.gapPx,
          args.scrollTop,
          args.viewportPx,
        )
        expect(w.rows).toBe(rows)
        for (const r of visible) {
          expect(r).toBeGreaterThanOrEqual(w.firstRow)
          expect(r).toBeLessThan(w.endRow)
        }
        expect(w.endRow - w.firstRow).toBeLessThanOrEqual(visible.length + 2)
        expect(w.endRow).toBeGreaterThan(w.firstRow)
        expect(w.start).toBe(w.firstRow * args.columns)
        expect(w.end).toBe(Math.min(args.count, w.endRow * args.columns))
      }),
    )
  })
})
