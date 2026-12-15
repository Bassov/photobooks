import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { layoutId, layoutsThatSuit, type Book, type Frame } from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import {
  getActiveSpreadId,
  resetActiveSpreadIdForTests,
  setActiveSpreadId,
} from '../../../editor/photoRootSession'
import { clearToasts, editorToasts } from '../state/toasts'
import { thumbOf } from './thumbs'
import { LEFT_KEY, takeLayout, useLayoutsBar } from './useLayoutsBar'

const photo = (id: string, assetId: string, x: number): Frame =>
  makeFrame({ id, assetId, rect: { x, y: 10, width: 80, height: 60 } })

/** Page 1, a pair with two landscape photos, a pair with none, the last page with one. */
function bookWith(templateId?: string): Book {
  return makeBook({
    settings: { trim: { widthMm: 200, heightMm: 150 } },
    assets: {
      a: { widthPx: 300, heightPx: 200 },
      b: { widthPx: 300, heightPx: 200 },
      c: {},
      d: {},
    },
    gallery: ['a', 'b', 'c', 'd'],
    spreads: [
      makeSpread({ id: 's0', frames: [] }),
      makeSpread({
        id: 's1',
        ...(templateId !== undefined && { templateId }),
        frames: [
          photo('f1', 'a', 10),
          photo('f2', 'b', 210),
          makeFrame({
            id: 't',
            kind: 'text',
            rect: { x: 0, y: 0, width: 50, height: 10 },
          }),
        ],
      }),
      makeSpread({ id: 's2', frames: [makeFrame({ id: 'e' })] }),
      makeSpread({ id: 's3', frames: [photo('f3', 'c', 10)] }),
    ],
  })
}

const load = (book: Book) => {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

beforeEach(() => {
  load(bookWith())
})

afterEach(() => {
  cleanup()
  clearToasts()
  resetBookStore()
  resetActiveSpreadIdForTests()
})

function Host({ spreadId }: { spreadId: string | null }) {
  const bar = useLayoutsBar(spreadId)
  return bar === null ? (
    <p>off</p>
  ) : (
    <div>
      {bar.row}
      <button type="button" onClick={bar.shuffle}>
        Shuffle
      </button>
    </div>
  )
}

const suitsOf = (index: number) => {
  const { book } = getBookStoreSnapshot()
  const spread = book.spreads[index]
  const photos = (spread?.frames ?? []).filter((f) => f.assetId !== undefined)
  return layoutsThatSuit(
    book,
    index,
    photos.map((f) =>
      book.assets[f.assetId ?? '']?.widthPx ? 'landscape' : 'square',
    ),
    [],
  ).map(layoutId)
}
const templateOf = (id: string) =>
  getBookStoreSnapshot().book.spreads.find((s) => s.id === id)?.templateId
const need = <T,>(v: T | undefined): T => {
  if (v === undefined) throw new Error('missing')
  return v
}
const tiles = () => screen.getAllByRole('radio')
const names = () => tiles().map((t) => t.getAttribute('aria-label'))
const pressed = () =>
  tiles()
    .filter((t) => t.getAttribute('aria-checked') === 'true')
    .map((t) => t.getAttribute('aria-label'))

describe('useLayoutsBar', () => {
  it('off with no spread, an unknown one, no photo, or one layout', () => {
    for (const id of [null, 'gone', 's0', 's2']) {
      const { unmount } = render(<Host spreadId={id} />)
      expect(screen.getByText('off')).toBeTruthy()
      unmount()
    }
  })

  it('the row: the first three that suit, in order, drawn small; none pressed off the list', () => {
    const suits = suitsOf(1)
    expect(suits.length).toBeGreaterThan(3)
    render(<Host spreadId="s1" />)
    expect(screen.getByRole('radiogroup').getAttribute('aria-label')).toBe(
      'Layouts for this spread',
    )
    expect(tiles().map((t) => (t.id === '' ? null : t))).toHaveLength(3)
    expect(tiles()[0]?.querySelectorAll('i').length).toBeGreaterThan(0)
    expect(pressed()).toEqual([])
    expect(tiles().every((t) => !t.hasAttribute('title'))).toBe(true)
    expect(tiles().every((t) => !t.hasAttribute('data-page'))).toBe(true)
  })

  it('the present layout is pressed; one further down takes the last place', () => {
    const suits = suitsOf(1)
    load(bookWith(suits[1]))
    const { unmount } = render(<Host spreadId="s1" />)
    expect(pressed()).toHaveLength(1)
    const first = names()
    expect(pressed()[0]).toBe(first[1])
    unmount()
    load(bookWith(suits[4]))
    const four = render(<Host spreadId="s1" />)
    expect(names().slice(0, 2)).toEqual(first.slice(0, 2))
    expect(pressed()).toEqual([names()[2]])
    expect(names()[2]).not.toBe(first[2])
    four.unmount()
    // the fourth is just past the row
    load(bookWith(suits[3]))
    const three = render(<Host spreadId="s1" />)
    expect(names().slice(0, 2)).toEqual(first.slice(0, 2))
    expect(pressed()).toEqual([names()[2]])
    expect(names()[2]).not.toBe(first[2])
    three.unmount()
    load(bookWith(suits[0]))
    render(<Host spreadId="s1" />)
    expect(names()).toEqual(first)
    expect(pressed()).toEqual([first[0]])
  })

  it('the photos’ shapes choose the row; a side of unknown size reads 1', () => {
    const shaped = (a: object, b: object | undefined) =>
      makeBook({
        settings: { trim: { widthMm: 200, heightMm: 150 } },
        assets: b === undefined ? { a } : { a, b },
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({
            id: 's1',
            frames: [photo('f1', 'a', 10), photo('f2', 'b', 210)],
          }),
          makeSpread({ id: 's2', frames: [] }),
        ],
      })
    const rowFor = (shape: 'portrait' | 'landscape' | 'square') => {
      const { book } = getBookStoreSnapshot()
      return layoutsThatSuit(book, 1, [shape, shape], [])
        .slice(0, 3)
        .map((l) => thumbOf(book, 1, l).name)
    }
    const cases = [
      [
        { widthPx: 200, heightPx: 300 },
        { widthPx: 200, heightPx: 300 },
        'portrait',
      ],
      [
        { widthPx: 300, heightPx: 200 },
        { widthPx: 300, heightPx: 200 },
        'landscape',
      ],
      // a width alone over a side of 1: wide; no size at all, or no asset: square
      [{ widthPx: 300 }, { widthPx: 300 }, 'landscape'],
      [{ heightPx: 300 }, { heightPx: 300 }, 'portrait'],
      [{}, undefined, 'square'],
    ] as const
    load(shaped({}, {}))
    // the three shapes give three rows, so each case is told apart
    expect(
      new Set(
        [rowFor('portrait'), rowFor('landscape'), rowFor('square')].map(String),
      ).size,
    ).toBe(3)
    for (const [a, b, shape] of cases) {
      load(shaped(a, b))
      const { unmount } = render(<Host spreadId="s1" />)
      expect(names(), shape).toEqual(rowFor(shape))
      unmount()
    }
  })

  it('two layouts that suit make a row', () => {
    const many = (n: number) =>
      makeBook({
        settings: { trim: { widthMm: 200, heightMm: 150 } },
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({
            id: 's1',
            frames: Array.from({ length: n }, (_, i) =>
              photo(`f${String(i)}`, `p${String(i)}`, i),
            ),
          }),
          makeSpread({ id: 's2', frames: [] }),
        ],
      })
    const n = Array.from({ length: 40 }, (_, i) => i + 1).find(
      (k) =>
        layoutsThatSuit(many(k), 1, Array<'square'>(k).fill('square'), [])
          .length === 2,
    )
    load(many(need(n)))
    render(<Host spreadId="s1" />)
    expect(tiles()).toHaveLength(2)
  })

  it('a tile takes its layout in one named step', () => {
    const suits = suitsOf(1)
    render(<Host spreadId="s1" />)
    fireEvent.click(need(tiles()[1]))
    expect(templateOf('s1')).toBe(suits[1])
    expect(getHistorySnapshot().undoLabel).toBe('Apply layout')
    expect(pressed()).toEqual([names()[1]])
    // text frames stay
    const frames = getBookStoreSnapshot().book.spreads[1]?.frames ?? []
    expect(frames.some((f) => f.id === 't')).toBe(true)
  })

  it('Shuffle walks every layout that suits once, then returns; each press its own step', () => {
    const suits = suitsOf(1)
    load(bookWith(suits[0]))
    render(<Host spreadId="s1" />)
    const seen: (string | undefined)[] = []
    suits.forEach(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
      seen.push(templateOf('s1'))
    })
    expect(seen).toEqual([...suits.slice(1), suits[0]])
    act(() => {
      undoBook()
    })
    expect(templateOf('s1')).toBe(suits.at(-1))
  })

  it('Shuffle from a layout not in the list starts at the first', () => {
    const suits = suitsOf(1)
    render(<Host spreadId="s1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
    expect(templateOf('s1')).toBe(suits[0])
  })

  it('a single page’s row is the page’s', () => {
    load(
      makeBook({
        settings: { trim: { widthMm: 200, heightMm: 150 } },
        assets: { a: {}, b: {} },
        spreads: [
          makeSpread({
            id: 's0',
            frames: [photo('f1', 'a', 10), photo('f2', 'b', 100)],
          }),
          makeSpread({ id: 's1', frames: [] }),
        ],
      }),
    )
    render(<Host spreadId="s0" />)
    expect(screen.getByRole('radiogroup').getAttribute('aria-label')).toBe(
      'Layouts for this page',
    )
    expect(tiles().every((t) => t.hasAttribute('data-page'))).toBe(true)
  })

  it('an open spread is the active one: ⇧] steps its layouts; closed, none', () => {
    const { rerender, unmount } = render(<Host spreadId="s1" />)
    expect(getActiveSpreadId()).toBe('s1')
    const before = templateOf('s1')
    act(() => {
      fireEvent.keyDown(window, {
        code: 'BracketRight',
        key: '}',
        shiftKey: true,
      })
    })
    expect(templateOf('s1')).not.toBe(before)
    rerender(<Host spreadId={null} />)
    expect(getActiveSpreadId()).toBeNull()
    // closed: the keys are gone, even with a spread active again
    setActiveSpreadId('s1')
    const after = templateOf('s1')
    act(() => {
      fireEvent.keyDown(window, {
        code: 'BracketRight',
        key: '}',
        shiftKey: true,
      })
    })
    expect(templateOf('s1')).toBe(after)
    unmount()
  })

  it('no spread open leaves the active spread as it is', () => {
    setActiveSpreadId('s2')
    render(<Host spreadId={null} />)
    expect(getActiveSpreadId()).toBe('s2')
  })

  it('a test build sets the layouts seam as the module loads', async () => {
    delete window.__polkaLayouts
    vi.stubEnv('VITE_TEST_FIXTURES', '1')
    vi.resetModules()
    await import('./useLayoutsBar')
    await vi.waitFor(() => {
      expect(window.__polkaLayouts).toBeDefined()
    })
    vi.unstubAllEnvs()
  })

  it('a deploy build carries no layouts seam', async () => {
    delete window.__polkaLayouts
    vi.stubEnv('VITE_TEST_FIXTURES', '')
    vi.resetModules()
    await import('./useLayoutsBar')
    // the seam's dynamic import would have settled by now
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(window.__polkaLayouts).toBeUndefined()
    vi.unstubAllEnvs()
  })
})

describe('takeLayout', () => {
  it('photos left without a frame go back to the tray and a toast counts them', () => {
    load(
      makeBook({
        settings: { trim: { widthMm: 200, heightMm: 150 } },
        assets: { a: {}, b: {}, c: {}, d: {} },
        gallery: ['a', 'b', 'c', 'd'],
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({
            id: 's1',
            frames: ['a', 'b', 'c', 'd'].map((id, i) =>
              photo(`f${id}`, id, i * 90),
            ),
          }),
          makeSpread({ id: 's2', frames: [] }),
        ],
      }),
    )
    takeLayout('s1', 'one-per-page')
    const placed = getBookStoreSnapshot().book.spreads[1]?.frames.flatMap(
      (f) => (f.assetId ? [f.assetId] : []),
    )
    expect(placed).toEqual(['a', 'b'])
    expect(editorToasts.visible.map((t) => [t.key, t.text])).toEqual([
      [LEFT_KEY, '2 photos left in the tray'],
    ])
  })

  it('one photo left reads the singular; a change that drops none says nothing', () => {
    load(
      makeBook({
        assets: { a: {}, b: {} },
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({
            id: 's1',
            frames: [photo('fa', 'a', 0), photo('fb', 'b', 100)],
          }),
          makeSpread({ id: 's2', frames: [] }),
        ],
      }),
    )
    takeLayout('s1', 'one-per-page')
    expect(editorToasts.visible).toHaveLength(0)
    takeLayout('s1', 'full-bleed')
    expect(editorToasts.visible.map((t) => t.text)).toEqual([
      '1 photo left in the tray',
    ])
  })

  it('an unknown spread changes nothing', () => {
    const before = getBookStoreSnapshot().book
    takeLayout('gone', 'one-per-page')
    expect(getBookStoreSnapshot().book).toBe(before)
    expect(editorToasts.visible).toHaveLength(0)
  })
})
