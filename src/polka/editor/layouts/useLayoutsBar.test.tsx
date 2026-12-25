import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyTemplate,
  contactSheetId,
  isTemplateId,
  type Book,
  type Frame,
} from '../../../core'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../editor/bookStore'
import {
  addSavedTemplate,
  resetSavedTemplatesForTests,
} from '../../../editor/savedTemplates'
import { forgetPutAside } from '../../../editor/layoutPutAside'
import {
  getActiveSpreadId,
  resetActiveSpreadIdForTests,
  setActiveSpreadId,
} from '../../../editor/photoRootSession'
import { clearToasts, editorToasts } from '../state/toasts'
import { thumbOf } from './thumbs'
import {
  LEFT_KEY,
  rowLayouts,
  takeLayout,
  useLayoutsBar,
} from './useLayoutsBar'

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

const loadAsIs = (book: Book) => {
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

/** Every spread with frames on a layout: its own, else a contact sheet of as many frames (no own arrangement). */
function laid(book: Book): Book {
  return book.spreads.reduce((next, spread) => {
    const n = spread.frames.filter((f) => f.kind !== 'text').length
    const id =
      spread.templateId ??
      (n > 0 ? contactSheetId(Math.min(n, 5), Math.ceil(n / 5)) : undefined)
    return id === undefined || !isTemplateId(id)
      ? next
      : applyTemplate(next, spread.id, id)
  }, book)
}

const load = (book: Book) => {
  loadAsIs(laid(book))
}

beforeEach(() => {
  load(bookWith())
})

afterEach(() => {
  cleanup()
  clearToasts()
  resetBookStore()
  resetSavedTemplatesForTests()
  resetActiveSpreadIdForTests()
  forgetPutAside()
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
  const photos = need(spread).frames.filter((f) => f.assetId !== undefined)
  return rowLayouts(
    book,
    index,
    need(spread),
    photos.map((f) =>
      book.assets[f.assetId ?? '']?.widthPx ? 'landscape' : 'square',
    ),
    [],
  ).suits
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

  it('the row: the sheet’s layouts that suit, under their sheet names, drawn small; none pressed off the ten', () => {
    // a contact sheet of two (the fixture's `laid`): no tile of the ten
    expect(suitsOf(1)).toEqual(['one-per-page', 'two-portraits', 'offset-pair'])
    render(<Host spreadId="s1" />)
    expect(screen.getByRole('radiogroup').getAttribute('aria-label')).toBe(
      'Layouts for this spread',
    )
    expect(names()).toEqual(['One per page', 'Two portraits', 'Offset pair'])
    expect(tiles()[0]?.querySelectorAll('i').length).toBeGreaterThan(0)
    expect(pressed()).toEqual([])
    expect(tiles().every((t) => !t.hasAttribute('title'))).toBe(true)
    expect(tiles().every((t) => !t.hasAttribute('data-page'))).toBe(true)
  })

  it('the present layout is pressed in its place', () => {
    for (const [at, id] of suitsOf(1).entries()) {
      load(bookWith(id))
      const { unmount } = render(<Host spreadId="s1" />)
      expect(names()).toEqual(['One per page', 'Two portraits', 'Offset pair'])
      expect(pressed()).toEqual([names()[at]])
      unmount()
    }
  })

  it('M302: the layout in use is always in the row, pressed: one of the ten off the row leads', () => {
    // three frames over two photos (⇧] steps by frames)
    load(bookWith('hero-two'))
    const { unmount } = render(<Host spreadId="s1" />)
    expect(names()).toEqual(['Hero + two', 'One per page', 'Two portraits'])
    expect(pressed()).toEqual(['Hero + two'])
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
    expect(templateOf('s1')).toBe('one-per-page')
    unmount()
    // a single page with one photo: four of the ten suit; the fourth in use leads, the others in order
    const page = (templateId: string) =>
      makeBook({
        settings: { trim: { widthMm: 200, heightMm: 150 } },
        assets: { a: { widthPx: 300, heightPx: 200 } },
        spreads: [
          makeSpread({ id: 's0', templateId, frames: [photo('f', 'a', 10)] }),
          makeSpread({ id: 's1', frames: [] }),
        ],
      })
    load(page('framed-single'))
    const fourth = render(<Host spreadId="s0" />)
    expect(names()).toEqual(['Framed single', 'Full bleed', 'One per page'])
    expect(pressed()).toEqual(['Framed single'])
    fourth.unmount()
    load(page('panorama'))
    render(<Host spreadId="s0" />)
    expect(names()).toEqual(['Full bleed', 'One per page', 'Panorama'])
    expect(pressed()).toEqual(['Panorama'])
  })

  it('M301: an old layout off the ten (2-up) is not offered and presses no tile', () => {
    load(bookWith('2-up'))
    render(<Host spreadId="s1" />)
    expect(names()).toEqual(['One per page', 'Two portraits', 'Offset pair'])
    expect(pressed()).toEqual([])
  })

  it('a layout merged into the sheet’s tile presses that tile, offered once', () => {
    // an upright book: there Two portraits is One per page within its margins
    const upright = (templateId: string) => {
      const book = bookWith(templateId)
      return {
        ...book,
        assets: {
          a: { widthPx: 200, heightPx: 300 },
          b: { widthPx: 200, heightPx: 300 },
        },
        settings: { ...book.settings, trim: { widthMm: 148, heightMm: 210 } },
      }
    }
    load(upright('two-portraits'))
    render(<Host spreadId="s1" />)
    expect(names()).toEqual(['One per page', 'Offset pair'])
    expect(pressed()).toEqual(['One per page'])
  })

  it('M302: after each ⇧] the one pressed tile is the layout in use', () => {
    load(bookWith('one-per-page'))
    render(<Host spreadId="s1" />)
    for (const id of ['offset-pair', 'two-portraits', 'one-per-page']) {
      act(() => {
        fireEvent.keyDown(window, {
          code: 'BracketRight',
          key: '}',
          shiftKey: true,
        })
      })
      expect(templateOf('s1')).toBe(id)
      expect(pressed()).toEqual([nameOf(id)])
    }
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
      return rowLayouts(book, 1, need(book.spreads[1]), [shape, shape], [])
        .suits.slice(0, 3)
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
    // wide photos and the others give two rows, so a width is told apart
    expect(
      new Set(
        [rowFor('portrait'), rowFor('landscape'), rowFor('square')].map(String),
      ).size,
    ).toBe(2)
    for (const [a, b, shape] of cases) {
      load(shaped(a, b))
      const { unmount } = render(<Host spreadId="s1" />)
      expect(names(), shape).toEqual(rowFor(shape))
      unmount()
    }
  })

  it('two layouts that suit make a row; one, or none of the ten, makes none', () => {
    const many = (n: number, templateId?: string) =>
      makeBook({
        settings: { trim: { widthMm: 200, heightMm: 150 } },
        spreads: [
          makeSpread({
            id: 's0',
            ...(templateId !== undefined && { templateId }),
            frames: Array.from({ length: n }, (_, i) =>
              photo(`f${String(i)}`, `p${String(i)}`, i),
            ),
          }),
          makeSpread({ id: 's1', frames: [] }),
        ],
      })
    // a single page with two photos: Two portraits and Offset pair
    load(many(2))
    const two = render(<Host spreadId="s0" />)
    expect(names()).toEqual(['Two portraits', 'Offset pair'])
    two.unmount()
    // five: Hero + grid alone, even in use; four: none of the ten
    for (const [n, id] of [
      [5, 'hero-grid'],
      [5, undefined],
      [4, 'hero-grid'],
    ] as const) {
      load(many(n, id))
      const { unmount } = render(<Host spreadId="s0" />)
      expect(screen.getByText('off')).toBeTruthy()
      unmount()
    }
  })

  it('pasted frames (no layout) of a count none of the ten has: Custom and the most frames, never no row', () => {
    // a pair whose photos came by paste: the spread holds no layout of its own
    const pasted = (n: number) =>
      makeBook({
        settings: { trim: { widthMm: 200, heightMm: 150 } },
        assets: Object.fromEntries(
          Array.from({ length: n }, (_, i) => [`p${String(i)}`, {}]),
        ),
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({
            id: 's1',
            frames: Array.from({ length: n }, (_, i) =>
              photo(`f${String(i)}`, `p${String(i)}`, 10 + i * 45),
            ),
          }),
          makeSpread({ id: 's2', frames: [] }),
        ],
      })
    // four and six: Hero + grid (five frames) holds the most; three of the ten hold three
    for (const [n, row] of [
      [4, ['Custom, 4 frames', 'Hero + grid']],
      [6, ['Custom, 6 frames', 'Hero + grid']],
      [7, ['Custom, 7 frames', 'Hero + grid']],
      [3, ['Custom, 3 frames', 'Landscape + two portraits', 'Hero + two']],
    ] as const) {
      loadAsIs(pasted(n))
      const { unmount } = render(<Host spreadId="s1" />)
      expect(names(), String(n)).toEqual(row)
      expect(pressed()).toEqual([`Custom, ${String(n)} frames`])
      unmount()
    }
    // a tile arranges the four pasted frames, all four photos kept; Undo brings the paste back
    loadAsIs(pasted(4))
    const before = getBookStoreSnapshot().book.spreads[1]
    render(<Host spreadId="s1" />)
    fireEvent.click(screen.getByRole('radio', { name: 'Hero + grid' }))
    expect(templateOf('s1')).toBe('hero-grid')
    const placed = (getBookStoreSnapshot().book.spreads[1]?.frames ?? [])
      .flatMap((f) => f.assetId ?? [])
      .sort()
    expect(placed).toEqual(['p0', 'p1', 'p2', 'p3'])
    // Hero + grid in use, the one layout that suits: no row (as five photos on it)
    expect(screen.getByText('off')).toBeTruthy()
    act(() => {
      undoBook()
    })
    expect(getBookStoreSnapshot().book.spreads[1]).toEqual(before)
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
    load(bookWith(suitsOf(1)[0]))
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
    // M315: a second press is a step of its own; one Undo goes back one press
    const first = templateOf('s1')
    act(() => {
      fireEvent.keyDown(window, {
        code: 'BracketRight',
        key: '}',
        shiftKey: true,
      })
    })
    expect(templateOf('s1')).not.toBe(first)
    act(() => {
      undoBook()
    })
    expect(templateOf('s1')).toBe(first)
    act(() => {
      undoBook()
    })
    expect(templateOf('s1')).toBe(before)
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

  it('back to two frames, the photo a layout put aside comes back in the same step (emptied-frame-is-drawn)', () => {
    load(
      makeBook({
        assets: { a: {}, b: {} },
        gallery: ['a', 'b'],
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({
            id: 'back',
            frames: [photo('fa', 'a', 0), photo('fb', 'b', 100)],
          }),
          makeSpread({ id: 's2', frames: [] }),
        ],
      }),
    )
    const placed = () =>
      getBookStoreSnapshot().book.spreads[1]?.frames.flatMap(
        (f) => f.assetId ?? [],
      )
    takeLayout('back', 'full-bleed')
    expect(placed()).toEqual(['a'])
    clearToasts()
    takeLayout('back', 'offset-pair')
    expect(placed()).toEqual(['a', 'b'])
    // nothing is left in the tray, so no toast; the change and the photo's return are one step
    expect(editorToasts.visible).toHaveLength(0)
    expect(getHistorySnapshot().undoLabel).toBe('Apply layout')
    undoBook()
    expect(placed()).toEqual(['a'])
    undoBook()
    expect(placed()).toEqual(['a', 'b'])
  })

  it('a put-aside photo placed elsewhere since stays there; the new frame stands empty', () => {
    load(
      makeBook({
        assets: { a: {}, b: {} },
        gallery: ['a', 'b'],
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({
            id: 'kept',
            frames: [photo('fa', 'a', 0), photo('fb', 'b', 100)],
          }),
          makeSpread({ id: 's2', frames: [makeFrame({ id: 'e' })] }),
        ],
      }),
    )
    takeLayout('kept', 'full-bleed')
    act(() => {
      loadAsIs({
        ...getBookStoreSnapshot().book,
        spreads: getBookStoreSnapshot().book.spreads.map((s) =>
          s.id !== 's2'
            ? s
            : { ...s, frames: [makeFrame({ id: 'e', assetId: 'b' })] },
        ),
      })
    })
    takeLayout('kept', 'offset-pair')
    const frames = getBookStoreSnapshot().book.spreads[1]?.frames ?? []
    expect(frames.map((f) => f.assetId)).toEqual(['a', undefined])
  })

  it('a layout that changes nothing puts no photo back', () => {
    load(
      makeBook({
        assets: { a: {}, b: {} },
        gallery: ['a', 'b'],
        spreads: [
          makeSpread({ id: 's0', frames: [] }),
          makeSpread({
            id: 'same',
            frames: [photo('fa', 'a', 0), photo('fb', 'b', 100)],
          }),
          makeSpread({ id: 's2', frames: [] }),
        ],
      }),
    )
    takeLayout('same', 'full-bleed')
    // an empty frame on the spread since; a saved layout that is not there changes nothing
    act(() => {
      loadAsIs({
        ...getBookStoreSnapshot().book,
        spreads: getBookStoreSnapshot().book.spreads.map((s) =>
          s.id !== 'same'
            ? s
            : {
                ...s,
                frames: [...s.frames, makeFrame({ id: 'e' })],
              },
        ),
      })
    })
    takeLayout('same', 'no-such-layout')
    const frames = getBookStoreSnapshot().book.spreads[1]?.frames ?? []
    expect(frames.map((f) => f.assetId)).toEqual(['a', undefined])
  })

  it('an unknown spread changes nothing', () => {
    const before = getBookStoreSnapshot().book
    takeLayout('gone', 'one-per-page')
    expect(getBookStoreSnapshot().book).toBe(before)
    expect(editorToasts.visible).toHaveLength(0)
  })
})

/** A fixture: spread `spreadId`'s frame `frameId` `dx` mm off its layout, the spread still on it (a drag would
 *  detach the spread from its layout). */
function moved(spreadId: string, frameId: string, dx: number) {
  const { book } = getBookStoreSnapshot()
  act(() => {
    loadAsIs({
      ...book,
      spreads: book.spreads.map((s) =>
        s.id !== spreadId
          ? s
          : {
              ...s,
              frames: s.frames.map((f) =>
                f.id !== frameId
                  ? f
                  : { ...f, rect: { ...f.rect, x: f.rect.x + dx } },
              ),
            },
      ),
    })
  })
}
const firstFrameOf = (index: number) =>
  need(
    getBookStoreSnapshot().book.spreads[index]?.frames.find(
      (f) => f.kind !== 'text',
    ),
  ).id

/** A built-in layout's name on spread 1, as the bar's tile reads it. */
const nameOf = (id: string | undefined) => {
  const known = need(id)
  if (!isTemplateId(known)) throw new Error(`not a layout: ${known}`)
  return thumbOf(getBookStoreSnapshot().book, 1, known).name
}

describe('the Custom tile (P16b)', () => {
  beforeEach(() => {
    load(bookWith(suitsOf(1)[0]))
  })

  it('a frame 0.6 mm off its layout: Custom first and pressed, the two that suit beside it', () => {
    const suits = suitsOf(1)
    moved('s1', firstFrameOf(1), 0.6)
    render(<Host spreadId="s1" />)
    expect(names()).toEqual([
      'Custom, 2 frames',
      ...suits.slice(0, 2).map(nameOf),
    ])
    expect(pressed()).toEqual(['Custom, 2 frames'])
    expect(tiles()[0]?.hasAttribute('data-own')).toBe(true)
    expect(tiles()[1]?.hasAttribute('data-own')).toBe(false)
    // the own frames drawn: the first block moved off the layout's
    expect(tiles()[0]?.querySelectorAll('i')).toHaveLength(2)
  })

  it('0.5 mm is still the layout: no Custom tile', () => {
    moved('s1', firstFrameOf(1), 0.5)
    render(<Host spreadId="s1" />)
    expect(names()).not.toContain('Custom, 2 frames')
    expect(pressed()).toHaveLength(1)
  })

  it('a press on Custom keeps the arrangement', () => {
    moved('s1', firstFrameOf(1), 0.6)
    const before = getBookStoreSnapshot().book
    render(<Host spreadId="s1" />)
    fireEvent.click(need(tiles()[0]))
    expect(getBookStoreSnapshot().book).toBe(before)
    expect(editorToasts.visible).toHaveLength(0)
  })

  it('Shuffle from Custom takes the first that suits; the toast says the arrangement is gone and Undo brings it back', () => {
    const suits = suitsOf(1)
    moved('s1', firstFrameOf(1), 0.6)
    const own = getBookStoreSnapshot().book.spreads[1]
    render(<Host spreadId="s1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
    expect(templateOf('s1')).toBe(suits[0])
    const [toast] = editorToasts.visible
    expect(toast?.text).toBe(
      `Pages 2–3 use ${nameOf(suits[0])}. The arrangement you made is gone`,
    )
    expect(toast?.action?.label).toBe('Undo')
    expect(names()[0]).not.toBe('Custom, 2 frames')
    act(() => {
      need(toast?.action?.onAction)()
    })
    expect(getBookStoreSnapshot().book.spreads[1]).toEqual(own)
    expect(names()[0]).toBe('Custom, 2 frames')
  })

  it('the toast names a single page, a contact sheet, a template, and the photos sent to the tray', () => {
    loadAsIs(
      laid(
        makeBook({
          settings: { trim: { widthMm: 200, heightMm: 150 } },
          assets: { a: {}, b: {} },
          gallery: ['a', 'b'],
          spreads: [
            makeSpread({
              id: 's0',
              templateId: 'one-per-page',
              frames: [photo('fa', 'a', 0)],
            }),
            makeSpread({
              id: 's1',
              frames: [photo('fb', 'b', 0), photo('fc', 'a', 100)],
            }),
            makeSpread({ id: 's2', frames: [] }),
          ],
        }),
      ),
    )
    const words = () => editorToasts.visible.map((t) => [t.text, t.more])
    moved('s0', 'fa', 1)
    takeLayout('s0', 'full-bleed')
    expect(words()).toEqual([
      ['Page 1 uses Full bleed. The arrangement you made is gone', undefined],
    ])
    moved('s1', firstFrameOf(1), 1)
    takeLayout('s1', contactSheetId(3, 2))
    expect(words()[0]?.[0]).toBe(
      'Pages 2–3 use a contact sheet. The arrangement you made is gone',
    )
    moved('s1', firstFrameOf(1), 1)
    takeLayout('s1', 'full-bleed')
    expect(words()).toEqual([
      [
        'Pages 2–3 use Full bleed. The arrangement you made is gone',
        '1 photo left in the tray',
      ],
    ])
    act(() => {
      undoBook()
    })
    const { id } = addSavedTemplate(
      'Wide pair',
      [{ x: 5, y: 5, w: 90, h: 90 }],
      2,
    )
    takeLayout('s1', id)
    expect(words()[0]?.[0]).toBe(
      'Pages 2–3 use Wide pair. The arrangement you made is gone',
    )
  })

  it('a template merged away beside a built-in still names the first tile, pressed', () => {
    const { book } = getBookStoreSnapshot()
    const spread = need(book.spreads[1])
    const slots = spread.frames
      .filter((f) => f.kind !== 'text')
      .map((f) => ({
        x: (f.rect.x / 400) * 100,
        y: (f.rect.y / 150) * 100,
        w: (f.rect.width / 400) * 100,
        h: (f.rect.height / 150) * 100,
      }))
    addSavedTemplate('Saved before', [{ x: 1, y: 1, w: 9, h: 9 }], 2)
    const tied = addSavedTemplate('Near the first', slots, 2)
    takeLayout('s1', tied.id)
    render(<Host spreadId="s1" />)
    expect(names()[0]).toBe('Near the first')
    expect(pressed()).toEqual(['Near the first'])
    expect(tiles()[0]?.hasAttribute('data-own')).toBe(false)
    expect(names().slice(1)).toEqual(suitsOf(1).slice(0, 2).map(nameOf))
  })

  it('a layout taken over a spread on its layout gives no toast', () => {
    takeLayout('s1', need(suitsOf(1)[1]))
    expect(editorToasts.visible).toHaveLength(0)
    // Custom and a layout that changes nothing (unknown): no toast either
    moved('s1', firstFrameOf(1), 0.6)
    takeLayout('s1', 'user-unknown')
    expect(editorToasts.visible).toHaveLength(0)
  })

  it('a spread whose frames have no layout is its own arrangement', () => {
    loadAsIs(bookWith())
    render(<Host spreadId="s1" />)
    expect(pressed()).toEqual(['Custom, 2 frames'])
  })
})
