import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fc } from '@fast-check/vitest'
import { assertProperty } from '../../testFixtures/assertProperty.test-helpers'
import { assert, describe, expect, it } from 'vitest'
import { resolveParentGrid, spreadParent } from '../parentSpreads'
import type { Book, ParentSpread, Spread } from '../schema'
import { makeBook, makeSpread } from '../testing/fixtures'
import {
  GRID_FIELDS,
  clampGridValue,
  effectiveGrid,
  gridFieldSource,
  patchGridOverride,
  mergeLayoutGrid,
  readGridField,
  resolveLayoutGrid,
  type GridField,
} from './layoutGrid'

type GridOverride = NonNullable<Spread['layoutGrid']>

const gates = JSON.parse(
  readFileSync(resolve(process.cwd(), 'quality/gates.json'), 'utf8'),
) as { pbt: { seed: number } }

/** Grid inheritance PBT: ≥1000 runs on the gates seed (item parent-spreads-inspector). */
const runs = {
  seed: gates.pbt.seed,
  numRuns: Math.max(1000, Number(process.env.FC_NUM_RUNS ?? 1000)),
}

describe('clampGridValue non-finite input', () => {
  it.each([
    ['columns', 1],
    ['rows', 1],
    ['top', 0],
    ['inside', 0],
    ['columnGutterMm', 0],
  ] as const)('%s falls back to %s', (field, expected) => {
    expect(clampGridValue(field, Number.NaN)).toBe(expected)
    expect(clampGridValue(field, Number.POSITIVE_INFINITY)).toBe(expected)
  })
})

describe('mergeLayoutGrid', () => {
  it('returns the book grid itself without an override', () => {
    const book = makeBook()
    expect(mergeLayoutGrid(book, book.spreads[0])).toBe(book.layoutGrid)
  })

  it('applies every overridden field and inherits the rest', () => {
    const spread = makeSpread({
      layoutGrid: {
        columns: 7,
        rows: 6,
        columnGutterMm: 1,
        rowGutterMm: 2,
        margins: { top: 3, bottom: 4, inside: 5, outside: 6 },
      },
    })
    const book = makeBook({ spreads: [spread] })
    expect(mergeLayoutGrid(book, spread)).toEqual(spread.layoutGrid)
    const partial = makeSpread({ layoutGrid: { rowGutterMm: 9 } })
    expect(mergeLayoutGrid(book, partial)).toEqual({
      ...book.layoutGrid,
      rowGutterMm: 9,
    })
  })

  it('reads inside / outside from the page-scoped margins', () => {
    const book = makeBook({
      layoutGrid: { margins: { top: 1, bottom: 1, inside: 11, outside: 22 } },
    })
    const { values } = effectiveGrid(book)
    expect(values.inside).toBe(11)
    expect(values.outside).toBe(22)
  })
})

const threeSpreads = [
  makeSpread({ id: 'a' }),
  makeSpread({ id: 'b' }),
  makeSpread({ id: 'c' }),
]

describe('resolveLayoutGrid', () => {
  it('memoizes by spread reference and recomputes when the grid changes', () => {
    const book = makeBook({ spreads: threeSpreads })
    const first = resolveLayoutGrid(book, 1)
    expect(resolveLayoutGrid(book, 1)).toBe(first)
    const next = makeBook({
      spreads: threeSpreads,
      layoutGrid: { columns: 4 },
    })
    expect(resolveLayoutGrid(next, 1)).not.toBe(first)
    expect(resolveLayoutGrid(next, 1).pages[0].columns).toHaveLength(4)
  })

  it('recomputes for the same spread when trim, spread count or index change', () => {
    const [a, b, c] = threeSpreads
    assert(a && b && c)
    const book = makeBook({ spreads: [a, b, c] })
    const first = resolveLayoutGrid(book, 1)
    expect(first.pages.map((p) => p.page)).toEqual([
      { x: 0, y: 0, width: 300, height: 300 },
      { x: 300, y: 0, width: 300, height: 300 },
    ])

    const narrow = makeBook({
      spreads: [a, b, c],
      settings: { trim: { widthMm: 200, heightMm: 300 } },
    })
    expect(resolveLayoutGrid(narrow, 1).pages[0].page.width).toBe(200)

    const shorter = makeBook({ spreads: [a, b] })
    expect(resolveLayoutGrid(shorter, 1).pages).toHaveLength(1)

    const moved = makeBook({ spreads: [b, a, c] })
    expect(resolveLayoutGrid(moved, 0).pages).toHaveLength(1)
  })

  it('falls back to the book grid for an index without a spread', () => {
    const book = makeBook({ spreads: threeSpreads, layoutGrid: { columns: 5 } })
    expect(resolveLayoutGrid(book, 9).values.columns).toBe(5)
    expect(resolveLayoutGrid(book, 9).source.columns).toBe('book')
  })

  it('resolves a candidate spread that is not stored yet', () => {
    const book = makeBook({ spreads: threeSpreads })
    const candidate = makeSpread({ id: 'a', layoutGrid: { columns: 3 } })
    expect(resolveLayoutGrid(book, 0, candidate).pages[0].columns).toHaveLength(
      3,
    )
  })

  it('mirrors inside across a facing spread and splits single pages', () => {
    const book = makeBook({
      layoutGrid: { margins: { top: 10, bottom: 20, inside: 30, outside: 12 } },
      spreads: threeSpreads,
    })
    const pages = resolveLayoutGrid(book, 1).pages
    assert(pages.length === 2)
    const [left, right] = pages
    expect(left.content.x).toBe(12)
    expect(left.content.x + left.content.width).toBe(270)
    expect(right.content.x).toBe(330)
    expect(right.content.x + right.content.width).toBe(588)
    expect(resolveLayoutGrid(book, 0).pages[0].content.x).toBe(30)
    expect(resolveLayoutGrid(book, 2).pages[0].content.x).toBe(12)
  })
})

const mm = fc.integer({ min: 0, max: 40 })

describe('resolveLayoutGrid properties', () => {
  const arbBook = fc.record({
    top: mm,
    bottom: mm,
    inside: mm,
    outside: mm,
    columns: fc.integer({ min: 1, max: 12 }),
    rows: fc.integer({ min: 1, max: 12 }),
    cg: fc.integer({ min: 0, max: 5 }),
    rg: fc.integer({ min: 0, max: 5 }),
    spreads: fc.integer({ min: 1, max: 5 }),
    index: fc.nat(),
  })

  function build(a: typeof arbBook extends fc.Arbitrary<infer T> ? T : never) {
    const book = makeBook({
      layoutGrid: {
        columns: a.columns,
        rows: a.rows,
        columnGutterMm: a.cg,
        rowGutterMm: a.rg,
        margins: {
          top: a.top,
          bottom: a.bottom,
          inside: a.inside,
          outside: a.outside,
        },
      },
      spreads: Array.from({ length: a.spreads }, (_, i) =>
        makeSpread({ id: `s${String(i)}` }),
      ),
    })
    return { book, index: a.index % a.spreads }
  }

  it('cells tile the content box', () => {
    return assertProperty(
      fc.property(arbBook, (a) => {
        const { book, index } = build(a)
        for (const page of resolveLayoutGrid(book, index).pages) {
          const { content, columns, rows } = page
          const colSum =
            columns.reduce((s, c) => s + c.width, 0) + (a.columns - 1) * a.cg
          const rowSum =
            rows.reduce((s, r) => s + r.height, 0) + (a.rows - 1) * a.rg
          expect(colSum).toBeCloseTo(content.width, 6)
          expect(rowSum).toBeCloseTo(content.height, 6)
          expect(columns[0]?.x).toBeCloseTo(content.x, 6)
          const lastCol = columns[columns.length - 1]
          expect((lastCol?.x ?? 0) + (lastCol?.width ?? 0)).toBeCloseTo(
            content.x + content.width,
            6,
          )
          const lastRow = rows[rows.length - 1]
          expect((lastRow?.y ?? 0) + (lastRow?.height ?? 0)).toBeCloseTo(
            content.y + content.height,
            6,
          )
        }
      }),
    )
  })

  it('facing pages mirror about the spine', () => {
    return assertProperty(
      fc.property(arbBook, (a) => {
        const count = Math.max(3, a.spreads)
        const { book } = build({ ...a, spreads: count })
        const mid = 1 + (a.index % (count - 2))
        const pages = resolveLayoutGrid(book, mid).pages
        assert(pages.length === 2)
        const [left, right] = pages
        const w = book.settings.trim.widthMm
        expect(right.content.x - w).toBeCloseTo(
          w - (left.content.x + left.content.width),
          6,
        )
        expect(right.content.width).toBeCloseTo(left.content.width, 6)
      }),
    )
  })
})

describe('master (parent) level', () => {
  const master = (layoutGrid?: GridOverride): ParentSpread => ({
    id: 'pa',
    name: 'Master A',
    frames: [],
    guides: [],
    ...(layoutGrid === undefined ? {} : { layoutGrid }),
  })

  /** The value a partial grid level stores for `field` (margins live in `margins`). */
  function levelValue(level: GridOverride | undefined, field: GridField) {
    const margin =
      field === 'top' ||
      field === 'bottom' ||
      field === 'inside' ||
      field === 'outside'
    return margin ? level?.margins?.[field] : level?.[field]
  }

  function setsField(level: GridOverride | undefined, field: GridField) {
    return levelValue(level, field) !== undefined
  }

  it('a field set only by the master reads source master', () => {
    const spread = makeSpread({ parentId: 'pa', layoutGrid: { rows: 4 } })
    const book = makeBook({
      spreads: [spread],
      parents: [master({ columns: 5, rows: 3, margins: { top: 7 } })],
    })
    const { values, source } = effectiveGrid(book, spread)
    expect(values.columns).toBe(5)
    expect(source.columns).toBe('master')
    expect(values.top).toBe(7)
    expect(source.top).toBe('master')
    expect(values.rows).toBe(4)
    expect(source.rows).toBe('spread')
    expect(values.bottom).toBe(15)
    expect(source.bottom).toBe('book')
  })

  it('None and a master without a grid keep the book grid itself', () => {
    const none = makeSpread({ parentId: null })
    const book = makeBook({
      spreads: [none],
      parents: [master({ columns: 5 })],
      defaultParentId: 'pa',
    })
    expect(mergeLayoutGrid(book, none)).toBe(book.layoutGrid)
    const plain = makeBook({ parents: [master()], defaultParentId: 'pa' })
    expect(mergeLayoutGrid(plain, plain.spreads[0])).toBe(plain.layoutGrid)
  })

  it('a new master grid object re-resolves the cached spread grid', () => {
    const book = makeBook({
      spreads: [makeSpread({ id: 's0' }), makeSpread({ id: 's1' })],
      parents: [master({ columns: 3 })],
      defaultParentId: 'pa',
    })
    const first = resolveLayoutGrid(book, 1)
    expect(first.pages[0].columns).toHaveLength(3)
    expect(resolveLayoutGrid(book, 1)).toBe(first)
    const next: Book = { ...book, parents: [master({ columns: 6 })] }
    const second = resolveLayoutGrid(next, 1)
    expect(second).not.toBe(first)
    expect(second.pages[0].columns).toHaveLength(6)
    expect(second.source.columns).toBe('master')
  })

  const arbPartial: fc.Arbitrary<GridOverride> = fc.record(
    {
      columns: fc.integer({ min: 1, max: 12 }),
      rows: fc.integer({ min: 1, max: 12 }),
      columnGutterMm: fc.integer({ min: 0, max: 10 }),
      rowGutterMm: fc.integer({ min: 0, max: 10 }),
      margins: fc.record(
        {
          top: fc.integer({ min: 0, max: 40 }),
          bottom: fc.integer({ min: 0, max: 40 }),
          inside: fc.integer({ min: 0, max: 40 }),
          outside: fc.integer({ min: 0, max: 40 }),
        },
        { requiredKeys: [] },
      ),
    },
    { requiredKeys: [] },
  )

  const scenario = fc.record({
    parentGrid: fc.option(arbPartial, { nil: undefined }),
    nextParentGrid: arbPartial,
    spreadGrid: fc.option(arbPartial, { nil: undefined }),
    parentId: fc.constantFrom(undefined, null, 'pa', 'ghost'),
    defaultParentId: fc.constantFrom(undefined, 'pa'),
    spreads: fc.integer({ min: 1, max: 4 }),
    index: fc.nat(),
  })

  function build(s: typeof scenario extends fc.Arbitrary<infer T> ? T : never) {
    const index = s.index % s.spreads
    const spreads = Array.from({ length: s.spreads }, (_, i) =>
      makeSpread({
        id: `s${String(i)}`,
        ...(i === index && s.parentId !== undefined
          ? { parentId: s.parentId }
          : {}),
        ...(i === index && s.spreadGrid !== undefined
          ? { layoutGrid: s.spreadGrid }
          : {}),
      }),
    )
    const book = makeBook({
      spreads,
      parents: [master(s.parentGrid)],
      ...(s.defaultParentId === undefined
        ? {}
        : { defaultParentId: s.defaultParentId }),
    })
    const spread = spreads[index]
    assert(spread !== undefined)
    return { book, index, spread }
  }

  it('effectiveGrid values equal resolveParentGrid; sources name the winning level', () => {
    return assertProperty(
      fc.property(scenario, (s) => {
        const { book, spread } = build(s)
        const chain = resolveParentGrid(book, spread)
        const parent = spreadParent(book, spread)
        const { values, source } = effectiveGrid(book, spread)
        for (const field of GRID_FIELDS) {
          expect(values[field]).toBe(readGridField(chain, field))
          const expected = setsField(spread.layoutGrid, field)
            ? 'spread'
            : setsField(parent?.layoutGrid, field)
              ? 'master'
              : 'book'
          expect(source[field]).toBe(expected)
        }
      }),
      runs,
    )
  })

  const arbGrid: fc.Arbitrary<Book['layoutGrid']> = fc.record({
    columns: fc.integer({ min: 1, max: 12 }),
    rows: fc.integer({ min: 1, max: 12 }),
    columnGutterMm: fc.integer({ min: 0, max: 10 }),
    rowGutterMm: fc.integer({ min: 0, max: 10 }),
    margins: fc.record({ top: mm, bottom: mm, inside: mm, outside: mm }),
  })

  it('every field is spread ?? master ?? book and its source names that level', () => {
    return assertProperty(
      fc.property(
        arbGrid,
        fc.option(arbPartial, { nil: undefined }),
        fc.option(arbPartial, { nil: undefined }),
        fc.boolean(),
        (bookGrid, masterGrid, spreadGrid, usesMaster) => {
          const spread = makeSpread({
            id: 's',
            ...(usesMaster ? { parentId: 'pa' } : {}),
            ...(spreadGrid === undefined ? {} : { layoutGrid: spreadGrid }),
          })
          const book = makeBook({
            layoutGrid: bookGrid,
            spreads: [spread],
            parents: [master(masterGrid)],
          })
          const { values, source } = effectiveGrid(book, spread)
          for (const field of GRID_FIELDS) {
            const own = levelValue(spreadGrid, field)
            const inherited = usesMaster
              ? levelValue(masterGrid, field)
              : undefined
            expect(values[field]).toBe(
              own ?? inherited ?? readGridField(bookGrid, field),
            )
            const expected =
              own !== undefined
                ? 'spread'
                : inherited !== undefined
                  ? 'master'
                  : 'book'
            expect(source[field]).toBe(expected)
            expect(gridFieldSource(book, spread, field)).toBe(expected)
          }
        },
      ),
      runs,
    )
  })

  it('a master grid edit reaches the cached resolved grid of its spreads', () => {
    return assertProperty(
      fc.property(scenario, (s) => {
        const { book, index, spread } = build(s)
        resolveLayoutGrid(book, index)
        const next: Book = {
          ...book,
          parents: [master(s.nextParentGrid)],
        }
        const resolved = resolveLayoutGrid(next, index)
        const chain = resolveParentGrid(next, spread)
        for (const field of GRID_FIELDS) {
          expect(resolved.values[field]).toBe(readGridField(chain, field))
        }
      }),
      runs,
    )
  })
})

describe('patchGridOverride', () => {
  it('keeps earlier overrides and margins when patching another field', () => {
    const first = patchGridOverride(undefined, { columns: 4, inside: 20 })
    const second = patchGridOverride(first, { rows: 3, outside: 8 })
    expect(second).toEqual({
      columns: 4,
      rows: 3,
      margins: { inside: 20, outside: 8 },
    })
  })

  it('writes no margins key for non-margin patches', () => {
    expect(patchGridOverride(undefined, { columns: 5 })).toEqual({ columns: 5 })
  })

  it('clamps patched values', () => {
    expect(patchGridOverride(undefined, { columns: 99, top: -1 })).toEqual({
      columns: 12,
      margins: { top: 0 },
    })
  })
})

describe('GRID_FIELDS', () => {
  it('lists the eight inspector fields', () => {
    expect(GRID_FIELDS).toHaveLength(8)
  })
})
