import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Endpaper } from '../../core'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getSpreadIdsSnapshot,
  resetBookStore,
} from '../../editor/bookStore'
import * as thumbs from '../../editor/thumbCache'
import { resetThumbCache, setThumbUrl } from '../../editor/thumbCache'
import { clearToasts } from '../editor/state/toasts'
import {
  end as endCarry,
  over as overCarry,
  start as startCarry,
} from '../editor/state/carry'
import { resetMode, setMode } from '../editor/state/mode'
import {
  back,
  getView,
  open,
  openCover,
  openEndpaper,
  resetView,
} from '../editor/state/view'
import { PlanHost } from './PlanHost'

/** The sharp tier (M321) a test hands out by hand: none until `setSharp`, as before it is encoded and decoded. */
const sharp = vi.hoisted(() => {
  const urls = new Map<string, string>()
  const listeners = new Set<() => void>()
  return {
    urls,
    subscribe: (fn: () => void) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    set: (id: string, url: string) => {
      urls.set(id, url)
      for (const fn of listeners) fn()
    },
  }
})
vi.mock('../cover/useSharpUrl', async () => {
  const { useSyncExternalStore } = await import('react')
  return {
    useSharpUrl: (id: string | undefined) =>
      useSyncExternalStore(sharp.subscribe, () =>
        id === undefined ? undefined : sharp.urls.get(id),
      ),
  }
})

function seed(
  endpaperAsset?: string,
  crop?: NonNullable<Endpaper['crop']>,
  same = false,
): void {
  const book = makeBook({
    spreads: ['a', 'b', 'c'].map((id) => makeSpread({ id, frames: [] })),
    settings: { endpapers: { enabled: true, same } },
  })
  resetBookStore({
    book: {
      ...book,
      cover: {
        ...book.cover,
        style: { ...book.cover.style, backFill: '#123456' },
      },
      endpapers: {
        front:
          endpaperAsset === undefined
            ? {}
            : {
                assetId: endpaperAsset,
                ...(crop === undefined ? {} : { crop }),
              },
        back: {},
      },
    },
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const cellsOf = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('.pk-fp-grid > .pk-fp-cell'),
]

function cellAt(container: HTMLElement, at: number): HTMLElement {
  const cell = cellsOf(container)[at]
  if (cell === undefined) throw new Error(`no cell ${String(at)}`)
  return cell
}

function paperAt(container: HTMLElement, at: number): Element {
  const paper = cellAt(container, at).querySelector('.pk-fp-paper')
  if (paper === null) throw new Error(`no paper in cell ${String(at)}`)
  return paper
}

function paperOf(cell: Element): Element {
  const paper = cell.querySelector('.pk-fp-paper')
  if (paper === null) throw new Error('no paper')
  return paper
}

/** The whole book's endpaper cell of `side`: the front's first, the back's last. */
function endAt(container: HTMLElement, side: 'front' | 'back'): HTMLElement {
  const ends = cellsOf(container).filter((c) => c.dataset.kind === 'endpaper')
  const cell = side === 'front' ? ends[0] : ends.at(-1)
  if (cell === undefined) throw new Error(`no ${side} endpaper`)
  return cell
}

/** The thumb `img` lands at its natural `width` × `height` (happy-dom decodes nothing). */
function loadThumb(
  img: HTMLImageElement | null | undefined,
  width: number,
  height: number,
) {
  if (img === null || img === undefined) throw new Error('no picture')
  Object.defineProperty(img, 'naturalWidth', {
    value: width,
    configurable: true,
  })
  Object.defineProperty(img, 'naturalHeight', {
    value: height,
    configurable: true,
  })
  fireEvent.load(img)
}

/** The kit's front face in the Cover cell. */
function frontAt(container: HTMLElement): Element {
  const front = paperAt(container, 0).querySelector('.pk-cover')
  if (front === null) throw new Error('no cover face')
  return front
}

/** A layout for happy-dom (it has none): one column of cells 120 tall, spread papers 266 × 99.75, a scrollport
 *  300 tall at the top; `scroll(y)` moves the grid up as a scroll by `y` would. */
function stubLayout() {
  let gridTop = 0
  const rect = (x: number, y: number, w: number, h: number) =>
    ({
      x,
      y,
      left: x,
      top: y,
      width: w,
      height: h,
      right: x + w,
      bottom: y + h,
      toJSON: () => ({}),
    }) as DOMRect
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      if (this.classList.contains('pk-fp-grid'))
        return rect(0, gridTop, 266, 720)
      if (this.classList.contains('pk-fp-paper')) return rect(0, 0, 266, 99.75)
      if (this.classList.contains('pk-fp-cell')) return rect(0, 0, 266, 120)
      return rect(0, 0, 266, 300)
    },
  )
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300)
  return {
    scroll(y: number, scroller: Element) {
      gridTop = -y
      fireEvent.scroll(scroller)
      fireEvent.scroll(scroller)
    },
  }
}

function scrollerOf(container: HTMLElement): Element {
  const scroller = container.querySelector('.pk-flatplan')
  if (scroller === null) throw new Error('no scrollport')
  return scroller
}

const drawnPapers = (container: HTMLElement) =>
  cellsOf(container).map((c) => c.querySelector('.po-paper') !== null)

describe('PlanHost', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    cleanup()
    clearToasts()
    resetView()
    resetThumbCache()
    sharp.urls.clear()
    resetBookStore()
  })

  it('draws the kit whole book over the book: cover, endpapers, a cell per spread with its pages', () => {
    seed()
    const { container } = render(<PlanHost />)
    expect(screen.getByRole('region', { name: 'Whole book' })).toBeTruthy()
    const cells = cellsOf(container)
    expect(cells.map((c) => c.dataset.kind)).toEqual([
      'cover',
      'endpaper',
      'spread',
      'spread',
      'spread',
      'endpaper',
    ])
    expect(
      cells.map((c) => c.querySelector('.pk-fp-label')?.textContent),
    ).toEqual([
      expect.stringContaining('Cover'),
      expect.stringContaining('Endpaper'),
      expect.stringContaining('1'),
      expect.stringContaining('2–3'),
      expect.stringContaining('4'),
      expect.stringContaining('Endpaper'),
    ])
    // the cover is the kit's front face in the cover's cloth; so are the endpapers
    const front = cells[0]?.querySelector<HTMLElement>(
      '.pk-cover[data-face="front"]',
    )
    expect(front?.style.getPropertyValue('--cloth')).toBe('#123456')
    const tint = cells[1]
      ?.querySelector<HTMLElement>('.pk-fp-endpaper')
      ?.style.getPropertyValue('--pk-fp-tint')
    expect(tint).toContain('#123456')
  })

  it('back from a spread, the cover or an endpaper: that cell has the focus as the book mounts; anew, none', () => {
    seed()
    const cases: [() => void, (c: HTMLElement) => HTMLElement][] = [
      [
        () => {
          open('c')
        },
        (c) => cellAt(c, 4),
      ],
      [openCover, (c) => cellAt(c, 0)],
      [
        () => {
          openEndpaper('back')
        },
        (c) => endAt(c, 'back'),
      ],
      [
        () => {
          openEndpaper('front')
        },
        (c) => endAt(c, 'front'),
      ],
    ]
    for (const [go, cell] of cases) {
      go()
      back()
      const { container, unmount } = render(<PlanHost />)
      expect(document.activeElement).toBe(cell(container))
      expect(cell(container).tabIndex).toBe(0)
      unmount()
    }
    resetView()
    render(<PlanHost />)
    expect(document.activeElement).toBe(document.body)
  })

  it('a click on a spread opens it, on the cover the Cover', () => {
    seed()
    const { container } = render(<PlanHost />)
    fireEvent.click(frontAt(container))
    expect(getView().view).toBe('cover')
    act(() => {
      resetView()
    })
    fireEvent.click(paperAt(container, 3))
    expect(getView()).toMatchObject({ view: 'spread', spreadId: 'b' })
  })

  it('an endpaper cell opens its sheet: a click on the front, Enter on the back (M289)', () => {
    seed()
    const { container } = render(<PlanHost />)
    const ends = cellsOf(container).filter((c) => c.dataset.kind === 'endpaper')
    expect(ends).toHaveLength(2)
    const back = endAt(container, 'back')
    fireEvent.click(paperOf(endAt(container, 'front')))
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'front' })
    act(() => {
      resetView()
    })
    // Space is no opener (the kit's cell opens on Enter only)
    fireEvent.keyDown(back, { key: ' ' })
    expect(getView().view).toBe('book')
    fireEvent.keyDown(back, { key: 'Enter' })
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'back' })
  })

  it('the cells follow the book: a delete from the keys leaves its cell', () => {
    seed()
    const { container } = render(<PlanHost />)
    const cell = cellAt(container, 3)
    act(() => {
      cell.focus()
    })
    fireEvent.keyDown(cell, { key: 'Delete' })
    expect([...getSpreadIdsSnapshot()]).toEqual(['a', 'c'])
    expect(
      cellsOf(container).filter((c) => c.dataset.kind === 'spread'),
    ).toHaveLength(2)
  })

  it('draws the papers of the rows in view and one row more, at the cell width; a scroll moves the window', async () => {
    const layout = stubLayout()
    seed()
    const { container } = render(<PlanHost />)
    // 300 tall, rows of 120: rows 0–2 meet the view, row 3 is the one below; row 4 (spread `c`) waits
    expect(drawnPapers(container)).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
    ])
    // the pair's width: the fixture's square pages make a 2:1 pair, which the cell's 99.75 height holds at 199.5
    const pair = cellAt(container, 3).querySelector<HTMLElement>('.po-paper')
    expect(pair?.style.width).toBe('199.5px')
    const scroller = scrollerOf(container)
    layout.scroll(400, scroller)
    // rows 3–5 meet the view, row 2 is the one above: the first spread's paper goes
    await waitFor(() => {
      expect(drawnPapers(container)).toEqual([
        false,
        false,
        true,
        true,
        true,
        false,
      ])
    })
    layout.scroll(560, scroller)
    await waitFor(() => {
      expect(drawnPapers(container)).toEqual([
        false,
        false,
        false,
        true,
        true,
        false,
      ])
    })
  })

  it('reads the thumbs of the cells past the drawn rows ahead, with no paper drawn there (book-pictures-stay)', () => {
    stubLayout()
    seed()
    const { book } = getBookStoreSnapshot()
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
    const withPhotos = (photoOf: (id: string) => string) => {
      resetBookStore({
        book: {
          ...book,
          spreads: ids.map((id) =>
            makeSpread({
              id,
              // an empty frame beside the photo: it asks for no thumb
              frames: [
                makeFrame({ id: `${id}-photo`, assetId: photoOf(id) }),
                makeFrame({ id: `${id}-empty` }),
              ],
            }),
          ),
        },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    }
    withPhotos((id) => `${id}1`)
    const ensure = vi.spyOn(thumbs, 'warmThumb')
    const { container } = render(<PlanHost />)
    const asked = () => new Set(ensure.mock.calls.map(([id]) => id))
    // cells 0–3 are drawn (cover, front endpaper, spreads a, b): the cells to 8 are warmed, spreads a–f
    expect(drawnPapers(container).slice(0, 6)).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
    ])
    expect(asked()).toEqual(new Set(['a1', 'b1', 'c1', 'd1', 'e1', 'f1']))
    // the book changes under spread f, drawn nowhere: its new photo is warmed
    ensure.mockClear()
    act(() => {
      withPhotos((id) => (id === 'f' ? 'f2' : `${id}1`))
    })
    expect(asked().has('f2')).toBe(true)
  })

  it('carries a spread by its label row in Arrange: its paper in the hand, its place faint; Esc sends it back; not in Design', () => {
    seed()
    const { container } = render(<PlanHost />)
    const grid = container.querySelector('.pk-fp-grid')
    const label = (at: number) =>
      cellAt(container, at).querySelector('.pk-fp-label') ?? document.body
    const hand = () => container.querySelector('.pk-spreadhand')
    // spread `b` (2–3) pressed and moved 20 px
    fireEvent.pointerDown(label(3), { pointerId: 1, button: 0 })
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          pointerId: 1,
          clientX: 20,
          clientY: 0,
        }),
      )
    })
    expect(hand()?.querySelector('.po-paper')).not.toBeNull()
    expect(cellAt(container, 3).hasAttribute('data-source')).toBe(true)
    expect(cellAt(container, 2).hasAttribute('data-source')).toBe(false)
    expect(grid?.hasAttribute('data-carrying')).toBe(true)
    // no gap in reach: no line
    expect(container.querySelector('.pk-insline')).toBeNull()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(hand()?.hasAttribute('data-back')).toBe(true)
    // on its way back nothing is carried
    expect(grid?.hasAttribute('data-carrying')).toBe(false)
    // the spread gone meanwhile: no hand
    act(() => {
      resetBookStore({
        book: makeBook({
          spreads: [makeSpread({ id: 'a', frames: [] })],
        }),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    })
    expect(hand()).toBeNull()
    // a one-spread book's page is single: nothing carries it
    expect(container.querySelector('[data-carries]')).toBeNull()
    act(() => {
      seed()
    })
    expect(container.querySelector('[data-carries]')).not.toBeNull()
    act(() => {
      setMode('design')
    })
    expect(container.querySelector('[data-carries]')).toBeNull()
    act(() => {
      resetMode()
    })
    expect(container.querySelector('[data-carries]')).not.toBeNull()
  })

  it('photos carried from the tray mark the grid as carrying (no paper lifts), one or several; the carry ended, it is off', () => {
    seed()
    const { container } = render(<PlanHost />)
    const grid = container.querySelector('.pk-fp-grid')
    expect(grid?.hasAttribute('data-carrying')).toBe(false)
    act(() => {
      startCarry({ kind: 'photos', assetIds: ['p1'] })
    })
    expect(grid?.hasAttribute('data-carrying')).toBe(true)
    act(() => {
      endCarry()
      startCarry({ kind: 'photos', assetIds: ['p1', 'p2', 'p3'] })
    })
    expect(grid?.hasAttribute('data-carrying')).toBe(true)
    // moving over places changes nothing
    act(() => {
      overCarry({ kind: 'spread', spreadId: 'b' })
    })
    expect(grid?.hasAttribute('data-carrying')).toBe(true)
    act(() => {
      endCarry()
    })
    expect(grid?.hasAttribute('data-carrying')).toBe(false)
    // a spread carried through the store is the host's own hand's to mark, not the store's
    act(() => {
      startCarry({ kind: 'spread', spreadId: 'b' })
    })
    expect(grid?.hasAttribute('data-carrying')).toBe(false)
    act(() => {
      endCarry()
    })
  })

  it('stands in the kit frame as no box of its own; Shuffle is off; the endpapers show they open', () => {
    seed()
    const { container } = render(<PlanHost />)
    expect(
      container.querySelector<HTMLElement>(':scope > div')?.style.display,
    ).toBe('contents')
    const shuffle = screen.getByRole('button', {
      name: 'Shuffle pages 2–3',
      hidden: true,
    })
    expect(shuffle.getAttribute('aria-disabled')).toBe('true')
    // page 1 and the last page are single pages (P11d): half a cell, `Page`, Shuffle by `page`
    const pages = cellsOf(container).filter((c) => c.dataset.side)
    expect(
      pages.map((c) => [c.dataset.side, c.getAttribute('aria-label')]),
    ).toEqual([
      ['right', 'Page 1'],
      ['left', 'Page 4'],
    ])
    expect(
      screen
        .getByRole('button', { name: 'Shuffle page 1', hidden: true })
        .getAttribute('aria-disabled'),
    ).toBe('true')
    const ends = container.querySelectorAll('.pk-fp-endpaper')
    expect(ends).toHaveLength(2)
    for (const end of ends) expect(end.hasAttribute('data-opens')).toBe(true)
  })

  it('the cover follows the book: a new title is on it', () => {
    seed()
    const { container } = render(<PlanHost />)
    // Type only (no photo) sets the title in lines, one span each
    const title = () =>
      [...container.querySelectorAll('.pk-cover-title > span')]
        .map((line) => line.textContent)
        .join(' ')
    const before = title()
    act(() => {
      const book = getBookStoreSnapshot().book
      const front = { ...book.cover.front, text: 'Lisbon in May' }
      resetBookStore({
        book: { ...book, cover: { ...book.cover, front } },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    })
    expect(title()).not.toBe(before)
    expect(title()).toContain('Lisbon in May')
  })

  it('an endpaper photo lies across its cell once its thumb is in', async () => {
    seed('ph')
    const { container } = render(<PlanHost />)
    const front = () => cellsOf(container)[1]?.querySelector('img')
    expect(front()).toBeFalsy()
    act(() => {
      setThumbUrl('ph', new ArrayBuffer(4), 'image/jpeg')
    })
    await waitFor(() => {
      expect(front()).toBeTruthy()
    })
    const photo = front()
    expect(photo?.getAttribute('draggable')).toBe('false')
    // the sheet's own picture, as laid: no zoom, no move
    expect(photo?.parentElement?.className).toBe('pk-endphoto')
    expect(photo?.parentElement?.style.transform).toBe(
      'translate(0.000%, 0.000%) scale(1)',
    )
    expect(cellsOf(container)[5]?.querySelector('img')).toBeFalsy()
  })

  it('a zoomed endpaper cell swaps its thumb for the sheet’s sharp file in the same picture (M346)', async () => {
    // zooms by shorthand (the polka tree's T3 reads a written zoom key as the interface's size)
    const zoom = 4
    seed('ph', { zoom, center: { x: 0.5, y: 0.5 } })
    stubLayout()
    const { container } = render(<PlanHost />)
    act(() => {
      setThumbUrl('ph', new ArrayBuffer(4), 'image/jpeg')
    })
    const front = () => cellsOf(container)[1]?.querySelector('img')
    await waitFor(() => {
      expect(front()?.getAttribute('src')).toMatch(/^blob:/)
    })
    const thumb = front()
    // a 640 × 427 thumb across a 266 × 99.75 cell at 400 % is drawn ×1.66 its own pixels
    loadThumb(thumb, 640, 427)
    act(() => {
      sharp.set('ph', 'blob:sharp-ph')
    })
    await waitFor(() => {
      expect(front()?.getAttribute('src')).toBe('blob:sharp-ph')
    })
    // the same element: no empty frame between the two files
    expect(front()).toBe(thumb)
    // the sharp file landing is not the thumb's size: it stays
    loadThumb(front(), 2560, 1707)
    expect(front()?.getAttribute('src')).toBe('blob:sharp-ph')
    expect(front()?.parentElement?.style.transform).toBe(
      'translate(0.000%, 0.000%) scale(4)',
    )
  })

  it('an endpaper cell its thumb covers keeps the thumb: no sharp file decoded into the whole book (INP)', async () => {
    seed('ph')
    stubLayout()
    const { container } = render(<PlanHost />)
    act(() => {
      setThumbUrl('ph', new ArrayBuffer(4), 'image/jpeg')
    })
    const front = () => cellsOf(container)[1]?.querySelector('img')
    await waitFor(() => {
      expect(front()?.getAttribute('src')).toMatch(/^blob:/)
    })
    const thumbSrc = front()?.getAttribute('src')
    // as laid, a 640 × 427 thumb across a 266 × 99.75 cell is drawn at 0.42 of its pixels
    loadThumb(front(), 640, 427)
    act(() => {
      sharp.set('ph', 'blob:sharp-ph')
    })
    expect(front()?.getAttribute('src')).toBe(thumbSrc)
  })

  it('a wide thumb is stretched by the cell’s height: at 120 % a 640 × 100 strip swaps for the sharp file', async () => {
    // zooms by shorthand, as the M346 case above
    const zoom = 1.2
    seed('ph', { zoom, center: { x: 0.5, y: 0.5 } })
    stubLayout()
    const { container } = render(<PlanHost />)
    act(() => {
      setThumbUrl('ph', new ArrayBuffer(4), 'image/jpeg')
    })
    // the place's own picture: `blob:sharp-ph` is already there (the M346 case drew it), so the thumb lies under
    // the sharp one until its img draws
    const front = () =>
      cellsOf(container)[1]?.querySelector<HTMLImageElement>(
        'img.pk-pic:not(.pk-pic-under)',
      )
    await waitFor(() => {
      expect(front()?.getAttribute('src')).toMatch(/^blob:/)
    })
    // the cell is ~100 px tall: the strip's 100 px rows drawn ×1.2
    loadThumb(front(), 640, 100)
    act(() => {
      sharp.set('ph', 'blob:sharp-ph')
    })
    await waitFor(() => {
      expect(front()?.getAttribute('src')).toBe('blob:sharp-ph')
    })
  })

  it('an endpaper cell shows its sheet’s crop; with one paper the back shows the front’s (M336)', async () => {
    // zooms by shorthand (the polka tree's T3 reads a written zoom key as the interface's size)
    const zoom = 1.5
    seed('ph', { zoom, center: { x: 0.5, y: 0.5 } }, true)
    const { container } = render(<PlanHost />)
    act(() => {
      setThumbUrl('ph', new ArrayBuffer(4), 'image/jpeg')
    })
    const boxOf = (at: number) =>
      cellsOf(container)[at]?.querySelector<HTMLElement>('.pk-endphoto')
    await waitFor(() => {
      expect(boxOf(5)?.querySelector('img')).toBeTruthy()
    })
    for (const at of [1, 5]) {
      expect(boxOf(at)?.style.transform).toBe(
        'translate(0.000%, 0.000%) scale(1.5)',
      )
    }
  })
})

/** A ResizeObserver that calls back only when a test resizes an element it watches. */
class FakeResizeObserver {
  static all: FakeResizeObserver[] = []
  readonly watched = new Set<Element>()
  disconnected = false
  constructor(private readonly fn: ResizeObserverCallback) {
    FakeResizeObserver.all.push(this)
  }
  observe(target: Element) {
    this.watched.add(target)
  }
  unobserve(target: Element) {
    this.watched.delete(target)
  }
  disconnect() {
    this.disconnected = true
    this.watched.clear()
  }
  static resize(target: Element) {
    for (const o of FakeResizeObserver.all) {
      if (o.watched.has(target)) o.fn([], o)
    }
  }
}

describe('PlanHost measure', () => {
  let frames: FrameRequestCallback[] = []
  const flushFrames = () => {
    const now = frames
    frames = []
    act(() => {
      for (const fn of now) fn(0)
    })
  }

  beforeEach(() => {
    FakeResizeObserver.all = []
    frames = []
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      frames.push(fn)
      return 40 + frames.length
    })
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    cleanup()
    resetBookStore()
  })

  const pairWidth = (container: HTMLElement) =>
    cellAt(container, 3).querySelector<HTMLElement>('.po-paper')?.style.width

  it('measures again on a resize of the scrollport or of the grid', () => {
    let paperHeight = 99.75
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        const h = this.classList.contains('pk-fp-paper') ? paperHeight : 120
        return {
          x: 0,
          y: 0,
          top: 0,
          left: 0,
          width: 266,
          height: h,
          right: 266,
          bottom: h,
          toJSON: () => ({}),
        }
      },
    )
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300)
    seed()
    const { container } = render(<PlanHost />)
    expect(pairWidth(container)).toBe('199.5px')
    paperHeight = 90
    FakeResizeObserver.resize(scrollerOf(container))
    flushFrames()
    expect(pairWidth(container)).toBe('180px')
    paperHeight = 80
    FakeResizeObserver.resize(need(container.querySelector('.pk-fp-grid')))
    flushFrames()
    expect(pairWidth(container)).toBe('160px')
  })

  it('measures again when the trim changes the pair aspect', () => {
    stubLayout()
    seed()
    const { container } = render(<PlanHost />)
    expect(pairWidth(container)).toBe('199.5px')
    act(() => {
      const book = getBookStoreSnapshot().book
      resetBookStore({
        book: {
          ...book,
          settings: {
            ...book.settings,
            trim: { ...book.settings.trim, widthMm: 150, heightMm: 300 },
          },
        },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    })
    // a 1:1 pair: the cell's 99.75 height is the width
    expect(pairWidth(container)).toBe('99.75px')
  })

  it('a spread added to a standing grid is drawn at once: no resize, no scroll, no frame; so is one put back', () => {
    stubLayout()
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(900)
    const put = (ids: readonly string[]) => {
      act(() => {
        resetBookStore({
          // no endpapers: the new spread's cell is the last one, past the old count
          book: makeBook({
            spreads: ids.map((id) => makeSpread({ id, frames: [] })),
            settings: { endpapers: { enabled: false, same: true } },
          }),
          sessionMeta: new Map(),
          importRunning: false,
          importExpectedCount: 0,
        })
      })
    }
    put(['a', 'b'])
    const { container } = render(<PlanHost />)
    const spreadsDrawn = () =>
      cellsOf(container)
        .filter((c) => c.dataset.kind === 'spread')
        .map((c) => c.querySelector('.po-paper') !== null)
    // 900 tall, rows of 120: every cell is in view
    expect(spreadsDrawn()).toEqual([true, true])
    put(['a', 'b', 'c'])
    // the grid's size, the scroll and the frames are as they were: only the count moved
    expect(frames).toHaveLength(0)
    expect(spreadsDrawn()).toEqual([true, true, true])
    // an Undo: the count goes back, the window with it
    put(['a', 'b'])
    expect(spreadsDrawn()).toEqual([true, true])
    // a Redo
    put(['a', 'b', 'c'])
    expect(spreadsDrawn()).toEqual([true, true, true])
  })

  it.each([
    // page 1's half paper (133) comes first; the pair's cell sets the width
    [['a', 'b', 'c'], 3, '266px'],
    // only single pages: the half paper twice (266), a page drawn alone at its half of it
    [['a', 'b'], 2, '133px'],
  ])(
    'measures a pair on a pair cell, not on a single page (%j)',
    (spreads, at, width) => {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        function (this: Element) {
          const half =
            this.classList.contains('pk-fp-paper') &&
            this.closest('[data-side]') !== null
          const w = half ? 133 : 266
          return {
            x: 0,
            y: 0,
            top: 0,
            left: 0,
            width: w,
            height: 200,
            right: w,
            bottom: 200,
            toJSON: () => ({}),
          }
        },
      )
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
        900,
      )
      resetBookStore({
        book: makeBook({
          spreads: spreads.map((id) => makeSpread({ id, frames: [] })),
        }),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      const { container } = render(<PlanHost />)
      expect(
        cellAt(container, at).querySelector<HTMLElement>('.po-paper')?.style
          .width,
      ).toBe(width)
    },
  )

  it("gives the kit's cells the book's shape, an A5 portrait one too", () => {
    resetBookStore({
      book: makeBook({
        settings: {
          ...makeBook().settings,
          trim: { widthMm: 148, heightMm: 210 },
        },
        spreads: [makeSpread({ id: 'a', frames: [] })],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const { container } = render(<PlanHost />)
    const host = container.firstElementChild as HTMLElement
    expect(host.style.getPropertyValue('--pk-pair-aspect')).toBe('296 / 210')
    expect(host.style.getPropertyValue('--pk-page-aspect')).toBe('148 / 210')
  })

  it('a burst of scrolls measures once, in a frame; the listener is passive', () => {
    const listen = vi.spyOn(HTMLElement.prototype, 'addEventListener')
    stubLayout()
    seed()
    const { container } = render(<PlanHost />)
    const scroller = scrollerOf(container)
    expect(listen).toHaveBeenCalledWith('scroll', expect.any(Function), {
      passive: true,
    })
    fireEvent.scroll(scroller)
    fireEvent.scroll(scroller)
    fireEvent.scroll(scroller)
    expect(frames).toHaveLength(1)
    flushFrames()
    fireEvent.scroll(scroller)
    expect(frames).toHaveLength(1)
  })

  it('stops measuring once gone: the frame, the observer, the scroll', () => {
    stubLayout()
    seed()
    const { container, unmount } = render(<PlanHost />)
    const scroller = scrollerOf(container)
    fireEvent.scroll(scroller)
    expect(frames).toHaveLength(1)
    unmount()
    expect(cancelAnimationFrame).toHaveBeenCalledWith(41)
    expect(FakeResizeObserver.all.every((o) => o.disconnected)).toBe(true)
    frames = []
    fireEvent.scroll(scroller)
    expect(frames).toHaveLength(0)
  })

  it.each(['.pk-fp-grid', '.pk-fp-cell[data-kind="spread"]', '.pk-fp-paper'])(
    'draws no paper while %s is not there to measure',
    (missing) => {
      stubLayout()
      vi.spyOn(Element.prototype, 'querySelector').mockImplementation(function (
        this: Element,
        selector: string,
      ) {
        // a pair's cell missing too when no spread cell is there
        return selector.startsWith(missing)
          ? null
          : this.querySelectorAll(selector).item(0)
      })
      seed()
      const { container } = render(<PlanHost />)
      expect(drawnPapers(container)).not.toContain(true)
    },
  )
})

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}
