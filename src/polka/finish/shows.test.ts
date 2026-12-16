import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Places, ShowRow } from './shows'

const revealed = vi.hoisted(() => ({ pages: [] as number[] }))
vi.mock('./reveal', () => ({
  reveal: (page: number) => {
    revealed.pages.push(page)
  },
}))

const { resetBookStore } = await import('../../editor/bookStore')
const { makeBook, makeSpread } = await import('../../core/testing/fixtures')
const { getView, open, resetView } = await import('../editor/state/view')
const { focusTable, goOf, kitRow, places, show } = await import('./shows')

const ROW: ShowRow = { kind: 'look', text: '1 empty frame on page 4' }
const NONE: Places = {
  missing: null,
  cover: null,
  settings: null,
  font: null,
  'settings:hosting': null,
}

/** The kit's frame names its table `main.pk-frame-table`. */
function table(): HTMLElement {
  const main = document.createElement('main')
  main.className = 'pk-frame-table'
  main.setAttribute('aria-label', 'Table')
  return document.body.appendChild(main)
}

function go(...args: Parameters<typeof goOf>): () => void {
  const run = goOf(...args)
  if (run === null) throw new Error('no Show')
  return run
}

beforeEach(() => {
  revealed.pages = []
  resetBookStore({
    book: makeBook({
      spreads: ['s0', 's1', 's2'].map((id) => makeSpread({ id })),
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  document.body.replaceChildren()
  resetView()
  resetBookStore()
})

describe('places', () => {
  it('is null for every place not built on main', () => {
    const { missing, 'settings:hosting': hosting, ...rest } = places()
    const { missing: none, 'settings:hosting': noHosting, ...unbuilt } = NONE
    expect(none).toBeNull()
    expect(noHosting).toBeNull()
    expect(rest).toStrictEqual(unbuilt)
    expect(hosting).not.toBeNull()
    expect(missing).not.toBeNull()
  })

  it('settings:hosting: opens Settings on Hosting, Back to the book', async () => {
    const { getSettings, resetSettingsForTests } =
      await import('../settings/settingsStore')
    const closeThen = vi.fn((after: () => void) => {
      after()
    })
    show(
      [{ ...ROW, shows: 'settings:hosting' }],
      'settings:hosting',
      closeThen,
      places(),
    )
    expect(closeThen).toHaveBeenCalledTimes(1)
    expect(getSettings()).toEqual({
      open: true,
      section: 'Hosting',
      back: 'book',
    })
    resetSettingsForTests()
  })

  it('missing: opens the tray’s review of missing files', async () => {
    const { isReviewOpen, setReviewOpen } =
      await import('../editor/missing/missingModel')
    go('missing', ROW, places())()
    expect(isReviewOpen()).toBe(true)
    setReviewOpen(false)
  })
})

describe('goOf', () => {
  it('one page: the row’s spread open, its frame picked, the focus on the table', () => {
    const main = table()
    go('spread:4', { ...ROW, spreadId: 's1', itemId: 'f' }, NONE)()
    expect(getView()).toMatchObject({
      view: 'spread',
      spreadId: 's1',
      pickedFrame: 'f',
    })
    expect(document.activeElement).toBe(main)
    expect(main.tabIndex).toBe(-1)
    expect(revealed.pages).toStrictEqual([])
  })

  it('one page with no place of its own: the page’s spread, nothing picked', () => {
    go('spread:4', ROW, NONE)()
    expect(getView()).toMatchObject({
      view: 'spread',
      spreadId: 's2',
      pickedFrame: null,
    })
    go('spread:3', ROW, NONE)()
    expect(getView().spreadId).toBe('s1')
    go('spread:1', ROW, NONE)()
    expect(getView().spreadId).toBe('s0')
  })

  it('a page past the book: the whole book', () => {
    open('s0')
    go('spread:6', ROW, NONE)()
    expect(getView().view).toBe('book')
    expect(revealed.pages).toStrictEqual([6])
  })

  it('several pages: the whole book, the first page revealed, the focus on the table', () => {
    const main = table()
    main.tabIndex = 0
    open('s1')
    go('book:3', { ...ROW, pages: [3, 7] }, NONE)()
    expect(getView().view).toBe('book')
    expect(revealed.pages).toStrictEqual([3])
    expect(document.activeElement).toBe(main)
    expect(main.tabIndex).toBe(0)
  })

  it('a named place: null until it exists, then its own line', () => {
    for (const place of Object.keys(NONE) as (keyof Places)[]) {
      expect(goOf(place, ROW, NONE)).toBeNull()
    }
    const to = vi.fn()
    go('cover', ROW, { ...NONE, cover: to })()
    expect(to).toHaveBeenCalledWith(ROW)
    expect(getView().view).toBe('book')
  })
})

describe('focusTable', () => {
  it('does nothing with no table', () => {
    const before = document.activeElement
    focusTable()
    expect(document.activeElement).toBe(before)
  })
})

describe('kitRow', () => {
  it('keeps a page’s row and a row of no place as they are', () => {
    const pages: ShowRow = { ...ROW, pages: [2, 5] }
    const one: ShowRow = { ...ROW, shows: 'spread:4', spreadId: 's2' }
    expect(kitRow(pages, NONE)).toBe(pages)
    expect(kitRow(one, NONE)).toBe(one)
    expect(kitRow({ ...ROW, shows: 'book:2' }, NONE)).toStrictEqual({
      ...ROW,
      shows: 'book:2',
    })
  })

  it('drops Show of a place not built', () => {
    expect(kitRow({ ...ROW, shows: 'settings' }, NONE)).toStrictEqual(ROW)
  })

  it('keeps the place’s name on a row with pages, so the kit does not send it to its pages', () => {
    const missing: ShowRow = { ...ROW, shows: 'missing', pages: [3, 12] }
    expect(kitRow(missing, NONE)).toBe(missing)
  })

  it('keeps Show of a place that exists', () => {
    const cover: ShowRow = { ...ROW, shows: 'cover' }
    expect(kitRow(cover, { ...NONE, cover: vi.fn() })).toBe(cover)
  })
})

describe('show', () => {
  it('closes onto the first listed row with that Show', () => {
    const closeThen = vi.fn((after: () => void) => {
      after()
    })
    show(
      [
        { ...ROW, text: 'a', pages: [2, 5] },
        { ...ROW, text: 'b', pages: [4], spreadId: 's2', itemId: 'f' },
        { ...ROW, text: 'c', pages: [4], spreadId: 's1' },
      ],
      'spread:4',
      closeThen,
      NONE,
    )
    expect(closeThen).toHaveBeenCalledTimes(1)
    expect(getView()).toMatchObject({ spreadId: 's2', pickedFrame: 'f' })
  })

  it('stays open while checking, for a Show no row has, and for a place not built', () => {
    const closeThen = vi.fn()
    show('checking', 'spread:4', closeThen, NONE)
    show([{ ...ROW, pages: [2] }], 'spread:4', closeThen, NONE)
    show([{ ...ROW, shows: 'cover' }], 'cover', closeThen, NONE)
    expect(closeThen).not.toHaveBeenCalled()
  })
})
