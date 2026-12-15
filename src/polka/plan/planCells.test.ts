import { afterEach, describe, expect, it } from 'vitest'
import type { Book, Spread } from '../../core/schema'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
} from '../../editor/bookStore'
import { getProblemRevisionSnapshot } from '../../editor/relink/hatch'
import {
  patchRelinkStatus,
  replaceRelinkStatuses,
} from '../../editor/relink/statusStore'
import { createKitCells } from './planCells'

function seed(spreads: Spread[], endpapers = true): Book {
  resetBookStore({
    book: makeBook({
      spreads,
      settings: { endpapers: { enabled: endpapers, same: true } },
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  return getBookStoreSnapshot().book
}

const spreadsOf = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    makeSpread({ id: `s${String(i)}`, frames: [] }),
  )

const book = () => getBookStoreSnapshot().book

describe('createKitCells', () => {
  afterEach(() => {
    replaceRelinkStatuses(new Map())
    resetBookStore()
  })

  it('a cell is new when only its empty or only its missing count changes', () => {
    const kit = createKitCells()
    const frames = [
      makeFrame({ id: 'f0', assetId: 'p0' }),
      makeFrame({ id: 'f1', assetId: 'p1' }),
    ]
    const spreads = [
      makeSpread({ id: 'a', frames }),
      makeSpread({ id: 'b', frames: [] }),
    ]
    const seeded = seed(spreads)
    resetBookStore({
      book: { ...seeded, assets: { p0: {}, p1: {} }, gallery: ['p0', 'p1'] },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const first = kit(book(), getProblemRevisionSnapshot())
    patchRelinkStatus('p0', 'missing')
    const second = kit(book(), getProblemRevisionSnapshot())
    expect(second[2]).toMatchObject({ missing: 1, empty: 0 })
    expect(second[2]).not.toBe(first[2])
    expect(second[3]).toBe(first[3])
    dispatchBookOp({ type: 'unplace', spreadId: 'a', frameId: 'f1' })
    const third = kit(book(), getProblemRevisionSnapshot())
    expect(third[2]).toMatchObject({ missing: 1, empty: 1 })
    expect(third[2]).not.toBe(second[2])
  })

  it('the kit cells in reading order: cover, endpapers, spreads with single first and last pages', () => {
    const cells = createKitCells()(seed(spreadsOf(3)), '')
    // strict: a pair has no `side` at all
    expect(cells).toStrictEqual([
      { key: -1, kind: 'cover', label: 'Cover', pages: 1, side: 'right' },
      { key: -2, kind: 'endpaper', label: 'Endpaper', pages: 2 },
      {
        key: 0,
        kind: 'spread',
        label: '1',
        pages: 1,
        side: 'right',
        empty: 0,
        missing: 0,
      },
      { key: 1, kind: 'spread', label: '2–3', pages: 2, empty: 0, missing: 0 },
      {
        key: 2,
        kind: 'spread',
        label: '4',
        pages: 1,
        side: 'left',
        empty: 0,
        missing: 0,
      },
      { key: -3, kind: 'endpaper', label: 'Endpaper', pages: 2 },
    ])
  })

  it('no endpaper cells when they are off', () => {
    const cells = createKitCells()(seed(spreadsOf(2), false), '')
    expect(cells.map((c) => c.kind)).toEqual(['cover', 'spread', 'spread'])
  })

  it('a spread keeps its key across moves and deletes; a new spread takes a new one', () => {
    const kit = createKitCells()
    kit(seed(spreadsOf(4)), '')
    dispatchBookOp({ type: 'moveSpread', spreadId: 's0', toIndex: 2 })
    dispatchBookOp({ type: 'removeSpread', spreadId: 's3' })
    dispatchBookOp({ type: 'addSpread', index: 0, id: 'n' })
    const keys = kit(book(), '')
      .filter((c) => c.kind === 'spread')
      .map((c) => c.key)
    // n, s1, s2, s0
    expect(keys).toEqual([4, 1, 2, 0])
  })

  it('a cell keeps its object while its values hold, and is new when they change', () => {
    const kit = createKitCells()
    const first = kit(
      seed([
        ...spreadsOf(2),
        makeSpread({ id: 'e', frames: [makeFrame({ id: 'f' })] }),
        ...spreadsOf(1).map((s) => ({ ...s, id: 'z' })),
      ]),
      '',
    )
    dispatchBookOp({ type: 'setTitle', title: 'Another' })
    const second = kit(book(), '')
    second.forEach((cell, i) => {
      expect(cell).toBe(first[i])
    })
    dispatchBookOp({ type: 'removeSpread', spreadId: 's0' })
    const third = kit(book(), '')
    // the spread now first is a single page: a new cell; `e` keeps its values
    const s1 = third.find((c) => c.kind === 'spread' && c.label === '1')
    expect(s1).toMatchObject({ pages: 1, side: 'right' })
    expect(s1).not.toBe(first[3])
    const e = third.find(
      (c) => c.kind === 'spread' && c.empty === 1 && c.label === '2–3',
    )
    expect(e).toBeDefined()
    expect(e).not.toBe(first[4])
  })
})
