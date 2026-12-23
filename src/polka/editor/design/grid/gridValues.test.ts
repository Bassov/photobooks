import { describe, expect, it } from 'vitest'
import {
  applyBookOp,
  effectiveGrid,
  resolveLayoutGrid,
  type Book,
  type ParentSpread,
} from '../../../../core'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { BACKGROUNDS, gridOf } from '../../../kitDesign'
import {
  backgroundOp,
  designGrid,
  FIELD_OF,
  gridLayout,
  gridNumbers,
  sameOp,
  samePanel,
  sourceOp,
  spreadGridPanel,
  valueOp,
  type GridLayout,
  type SpreadGridPanel,
} from './gridValues'

const master: ParentSpread = {
  id: 'm',
  name: 'Master',
  frames: [],
  guides: [],
  layoutGrid: { columns: 6, rows: 4, margins: { inside: 18 } },
}

/** A 280 × 210 book of three spreads (page 1, pages 2–3, page 4) with master A by default. */
function book(over: Parameters<typeof makeBook>[0] = {}): Book {
  return makeBook({
    settings: { trim: { widthMm: 280, heightMm: 210 } },
    parents: [master],
    defaultParentId: 'm',
    spreads: [
      makeSpread({ id: 's0' }),
      makeSpread({ id: 's1' }),
      makeSpread({ id: 's2' }),
    ],
    ...over,
  })
}

function withSpread(b: Book, id: string, patch: object): Book {
  return {
    ...b,
    spreads: b.spreads.map((s) => (s.id === id ? { ...s, ...patch } : s)),
  }
}

function need(p: SpreadGridPanel | null): SpreadGridPanel {
  if (p === null) throw new Error('no panel')
  return p
}

function needLayout(l: GridLayout | null): GridLayout {
  if (l === null) throw new Error('no layout')
  return l
}

describe('map M', () => {
  const values = {
    columns: 3,
    rows: 2,
    columnGutterMm: 4,
    rowGutterMm: 6,
    top: 10,
    bottom: 11,
    inside: 12,
    outside: 13,
  }

  it("names each engine field by the kit's key", () => {
    expect(FIELD_OF).toEqual({
      cols: 'columns',
      rows: 'rows',
      gutter: 'columnGutterMm',
      rowGap: 'rowGutterMm',
      top: 'top',
      bottom: 'bottom',
      inside: 'inside',
      outside: 'outside',
    })
  })

  it("gives the kit's grid and its eight numbers", () => {
    expect(designGrid(values)).toEqual({
      cols: 3,
      rows: 2,
      gutter: 4,
      rowGap: 6,
      margins: { top: 10, bottom: 11, inside: 12, outside: 13 },
    })
    expect(gridNumbers(values)).toEqual({
      cols: 3,
      rows: 2,
      gutter: 4,
      rowGap: 6,
      top: 10,
      bottom: 11,
      inside: 12,
      outside: 13,
    })
  })
})

describe('spreadGridPanel', () => {
  it('is null for a spread that is gone', () => {
    expect(spreadGridPanel(book(), 'nope')).toBeNull()
  })

  it("reads From master with the master's letter and its numbers, no dots", () => {
    const p = need(spreadGridPanel(book(), 's1'))
    expect(p.master).toBe('A')
    expect(p.source).toBe('master')
    expect(p.values).toMatchObject({ cols: 6, rows: 4, inside: 18, top: 15 })
    expect([...p.differs]).toEqual([])
    expect([...p.own]).toEqual([])
    expect(p.equalMargins).toBe(false)
  })

  it('reads Custom with a dot on each own number that differs from the master', () => {
    const b = withSpread(book(), 's1', {
      layoutGrid: { columns: 6, margins: { inside: 21 } },
    })
    const p = need(spreadGridPanel(b, 's1'))
    expect(p.source).toBe('custom')
    expect(p.values.inside).toBe(21)
    expect([...p.differs]).toEqual(['inside'])
    expect([...p.own].sort()).toEqual(['columns', 'inside'])
  })

  it('reads a spread with no master as Custom without a master or dots', () => {
    const b = withSpread(book(), 's1', {
      parentId: null,
      layoutGrid: { columnGutterMm: 9 },
    })
    const p = need(spreadGridPanel(b, 's1'))
    expect(p.master).toBeNull()
    expect(p.source).toBe('custom')
    expect(p.values).toMatchObject({ cols: 2, gutter: 9 })
    expect([...p.differs]).toEqual([])
    expect(p.equalMargins).toBe(true)
  })

  it("picks the swatch of the spread's colour, else the page colour, else white", () => {
    expect(need(spreadGridPanel(book(), 's1')).background).toBe(0)
    const cream = withSpread(book(), 's1', { backgroundColor: '#F2ECDF' })
    expect(need(spreadGridPanel(cream, 's1')).background).toBe(1)
    const page = book({
      settings: { trim: { widthMm: 280, heightMm: 210 }, pageColor: '#111111' },
    })
    expect(need(spreadGridPanel(page, 's1')).background).toBe(5)
    const odd = withSpread(book(), 's1', { backgroundColor: '#123456' })
    expect(need(spreadGridPanel(odd, 's1')).background).toBe(-1)
  })
})

describe('samePanel', () => {
  const panel = (b: Book, id = 's1') => spreadGridPanel(b, id)

  it('reads two builds of an unchanged spread, or one with a guide added, as the same', () => {
    expect(samePanel(panel(book()), panel(book()))).toBe(true)
    const guided = applyBookOp(book(), {
      type: 'addGuide',
      spreadId: 's1',
      orientation: 'vertical',
      offsetMm: 20,
    })
    expect(samePanel(panel(book()), panel(guided))).toBe(true)
    expect(samePanel(null, null)).toBe(true)
  })

  it('tells apart a panel and none', () => {
    expect(samePanel(panel(book()), null)).toBe(false)
    expect(samePanel(null, panel(book()))).toBe(false)
  })

  it.each<[string, (p: SpreadGridPanel) => SpreadGridPanel]>([
    ['the spread', (p) => ({ ...p, spreadId: 's2' })],
    ['the master', (p) => ({ ...p, master: 'B' })],
    ['the source', (p) => ({ ...p, source: 'custom' })],
    ['a number', (p) => ({ ...p, values: { ...p.values, gutter: 99 } })],
    ['a dot', (p) => ({ ...p, differs: new Set(['top'] as const) })],
    ['an own field', (p) => ({ ...p, own: new Set(['rows'] as const) })],
    ['the margins as one', (p) => ({ ...p, equalMargins: true })],
    ['the swatch', (p) => ({ ...p, background: 3 })],
  ])('tells apart %s', (_, change) => {
    const p = need(panel(book()))
    expect(samePanel(p, change(p))).toBe(false)
  })

  it('tells apart sets of one size with other members', () => {
    const p = need(panel(withSpread(book(), 's1', { layoutGrid: { rows: 3 } })))
    expect(samePanel(p, { ...p, own: new Set(['columns'] as const) })).toBe(
      false,
    )
    expect(samePanel(p, { ...p, own: new Set(['rows'] as const) })).toBe(true)
  })
})

describe('ops', () => {
  const run = (b: Book, op: ReturnType<typeof valueOp> | null) =>
    op === null ? b : applyBookOp(b, op)
  const values = (b: Book, id = 's1') =>
    effectiveGrid(
      b,
      b.spreads.find((s) => s.id === id),
    ).values

  it("a typed number is the spread's own", () => {
    const b = book()
    const p = need(spreadGridPanel(b, 's1'))
    expect(valueOp(p, 'cols', 3, false)).toEqual({
      type: 'setSpreadGrid',
      spreadId: 's1',
      patch: { columns: 3 },
    })
    expect(values(run(b, valueOp(p, 'gutter', 7, false))).columnGutterMm).toBe(
      7,
    )
  })

  it('with Same on all sides a margin sets the four; another number only itself', () => {
    const p = need(spreadGridPanel(book(), 's1'))
    expect(valueOp(p, 'inside', 20, true)).toMatchObject({
      patch: { top: 20, bottom: 20, inside: 20, outside: 20 },
    })
    expect(valueOp(p, 'rows', 3, true)).toMatchObject({ patch: { rows: 3 } })
  })

  it('with no master a number goes to the book, unless the spread holds it', () => {
    const b = withSpread(book(), 's1', {
      parentId: null,
      layoutGrid: { columnGutterMm: 9 },
    })
    const p = need(spreadGridPanel(b, 's1'))
    expect(valueOp(p, 'cols', 4, false)).toEqual({
      type: 'setBookGrid',
      patch: { columns: 4 },
    })
    expect(valueOp(p, 'gutter', 3, false)).toEqual({
      type: 'setSpreadGrid',
      spreadId: 's1',
      patch: { columnGutterMm: 3 },
    })
  })

  it("From master drops the spread's own numbers; Custom takes the shown ones", () => {
    const own = withSpread(book(), 's1', { layoutGrid: { columns: 3 } })
    const p = need(spreadGridPanel(own, 's1'))
    expect(sourceOp(p, 'custom')).toBeNull()
    const reset = run(own, sourceOp(p, 'master'))
    expect(need(spreadGridPanel(reset, 's1')).source).toBe('master')

    const rest = need(spreadGridPanel(book(), 's1'))
    expect(sourceOp(rest, 'master')).toBeNull()
    const custom = run(book(), sourceOp(rest, 'custom'))
    const after = need(spreadGridPanel(custom, 's1'))
    expect(after.source).toBe('custom')
    expect(after.values).toEqual(rest.values)
    expect(after.own.size).toBe(8)
  })

  it('with no master the source never changes', () => {
    const b = withSpread(book(), 's1', { parentId: null })
    const p = need(spreadGridPanel(b, 's1'))
    expect(sourceOp(p, 'master')).toBeNull()
  })

  it('Same on all sides on gives the four margins Top; off or equal does nothing', () => {
    const b = book()
    const p = need(spreadGridPanel(b, 's1'))
    expect(sameOp(p, false)).toBeNull()
    const after = values(run(b, sameOp(p, true)))
    expect([after.top, after.bottom, after.inside, after.outside]).toEqual([
      15, 15, 15, 15,
    ])
    const equal = need(spreadGridPanel(book(), 's0'))
    expect(sameOp({ ...equal, equalMargins: true }, true)).toBeNull()
  })

  it("a swatch is the spread's colour", () => {
    expect(backgroundOp('s1', 1)).toEqual({
      type: 'setSpreadBackground',
      spreadId: 's1',
      color: BACKGROUNDS[1]?.color,
    })
    expect(backgroundOp('s1', 99)).toBeNull()
  })
})

describe('gridLayout', () => {
  it('is null for a spread that is gone', () => {
    expect(gridLayout(book(), 'nope')).toBeNull()
  })

  it("a master's id (P32a): its own grid over the book's, a pair", () => {
    const layout = needLayout(gridLayout(book(), 'm'))
    expect(layout.spreadMm).toEqual({ w: 560, h: 210 })
    expect(layout.half).toBeNull()
    expect(layout.grid.cols).toBe(6)
    expect(layout.grid.rows).toBe(4)
    expect(layout.grid.margins.inside).toBe(18)
  })

  it("draws a pair at twice the trim with the engine's numbers", () => {
    const b = book()
    expect(gridLayout(b, 's1')).toEqual({
      grid: designGrid(resolveLayoutGrid(b, 1).values),
      spreadMm: { w: 560, h: 210 },
      half: null,
    })
  })

  it('a first page is the right half, a last page the left', () => {
    expect(gridLayout(book(), 's0')?.half).toBe('right')
    expect(gridLayout(book(), 's2')?.half).toBe('left')
  })

  it("the kit's bands lie where the engine's columns are", () => {
    const b = book()
    const { grid, spreadMm } = needLayout(gridLayout(b, 's1'))
    const pages = resolveLayoutGrid(b, 1).pages
    const kit = gridOf(grid, spreadMm)
    pages.forEach((page, side) => {
      page.columns.forEach((col, k) => {
        expect(col.x).toBeCloseTo(kit.colX(side as 0 | 1, k) * spreadMm.w, 6)
        expect(col.width).toBeCloseTo(kit.colW * spreadMm.w, 6)
      })
      page.rows.forEach((row, r) => {
        expect(row.y).toBeCloseTo(kit.rowY(r) * spreadMm.h, 6)
        expect(row.height).toBeCloseTo(kit.rowH * spreadMm.h, 6)
      })
    })
  })
})
