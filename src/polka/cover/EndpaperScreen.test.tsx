import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book } from '../../core'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import { spreadPlacedIds } from '../editor/tray/trayPhotos'
import { clearToasts, editorToasts } from '../editor/state/toasts'
import { end, start } from '../editor/state/carry'
import { getView, openEndpaper } from '../editor/state/view'
import { EndpaperScreen } from './EndpaperScreen'

// the picture's address: a cached image for a file the library knows; the missing files the test names
const { missing } = vi.hoisted(() => ({ missing: new Set<string>() }))
vi.mock('../../editor/useCachedCoverUrl', () => ({
  useCachedCoverUrl: (key: string | undefined) =>
    key === undefined ? undefined : `blob:${key}`,
}))
vi.mock('../../editor/relink/hatch', () => ({
  getProblemRevisionSnapshot: () => 'r',
  missingAssetChecker: () => (id: string) => missing.has(id),
}))

/** A file in the library: what its cache key is made of. */
const FILE = { sourceRootId: 'root', byteSize: 1, mtimeMs: 1 }

/** A 280 × 210 book in `colour` with `a1` and `b2` in the tray (on no spread); `photo` across the front endpaper. */
function seed(
  options: { colour?: string; photo?: boolean; same?: boolean } = {},
): void {
  let book: Book = makeBookWithAsset('a1', { place: false })
  book = {
    ...book,
    assets: {
      a1: {
        ...book.assets.a1,
        ...FILE,
        relativePath: 'a1.jpg',
        widthPx: 3000,
        heightPx: 2000,
      },
      b2: {
        ...book.assets.a1,
        ...FILE,
        relativePath: 'b2.jpg',
        widthPx: 2000,
        heightPx: 3000,
      },
    },
    gallery: ['a1', 'b2'],
  }
  book = applyBookOp(book, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  if (options.colour !== undefined)
    book = applyBookOp(book, {
      type: 'setCoverStyle',
      patch: { backFill: options.colour },
    })
  if (options.same === false)
    book = applyBookOp(book, { type: 'setEndpapersSame', same: false })
  if (options.photo === true)
    book = applyBookOp(book, {
      type: 'setEndpaperPhoto',
      side: 'front',
      assetId: 'a1',
    })
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const book = () => getBookStoreSnapshot().book

/** The scale the sheet paints its photo at: the zoom as the user sees it. */
function paintedScale(): number {
  const photo = need(document.querySelector<HTMLElement>('.pk-endphoto'))
  const m = /scale\(([\d.]+)\)/.exec(photo.style.transform)
  return Number(need(m)[1])
}

/** The front sheet's photo at 200 % about its middle (its turns kept): at 100 % a drag has no reach (M332). */
function zoomFront(): void {
  const turns = book().endpapers.front.crop?.quarterTurns
  const zoom = 2
  act(() => {
    resetBookStore({
      book: applyBookOp(book(), {
        type: 'setEndpaperCrop',
        side: 'front',
        crop: {
          zoom,
          center: { x: 0.5, y: 0.5 },
          ...(turns === undefined ? {} : { quarterTurns: turns }),
        },
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
  })
}
const paper = () => document.querySelector<HTMLElement>('.pk-endsheet-paper')
const words = () => document.querySelector('.pk-endsheet-words')
const notes = () =>
  [...document.querySelectorAll('.pk-tnote')].map((n) => n.textContent)
const sameSwitch = () => screen.getByRole('switch')
const ring = () => document.querySelector('.pk-endphoto-ring')
const keyDown = (key: string, mods: { shiftKey?: boolean } = {}) => {
  act(() => {
    fireEvent.keyDown(window, { key, ...mods })
  })
}

/** The element, or the test fails here. */
function need<T>(value: T | null): T {
  if (value === null) throw new Error('missing element')
  return value
}

describe('EndpaperScreen: a plain sheet (N1)', () => {
  beforeEach(() => {
    seed()
  })
  afterEach(() => {
    cleanup()
    resetBookStore()
  })

  it('"Plain": the front sheet in the tint, the words, the notes, its bar', () => {
    render(<EndpaperScreen side="front" />)
    const sheet = screen.getByRole('button', { name: 'Front endpaper, plain' })
    expect(sheet.getAttribute('data-side')).toBe('front')
    expect(sheet.style.background).toMatch(/#747372|rgb\(116, 115, 114\)/)
    expect(words()?.textContent).toBe(
      'Drop a photo here, or leave the endpaper plain',
    )
    expect(words()?.getAttribute('data-tone')).toBe('on-ink')
    expect(words()?.hasAttribute('data-full')).toBe(true)
    expect(notes()).toEqual([
      'Glued inside the front cover',
      'The first leaf of the book',
    ])
    expect(document.querySelector('.pk-endsheet-fold')).not.toBeNull()
    expect(document.querySelector('.pk-endphoto')).toBeNull()
    expect(screen.getByRole('toolbar', { name: 'Endpaper' })).toBeTruthy()
    expect(screen.getByText('Front endpaper')).toBeTruthy()
    expect(sameSwitch()).toHaveProperty('checked', true)
    expect(screen.getByText('Same on back endpaper')).toBeTruthy()
    expect(
      screen
        .getByRole('button', { name: 'Next spread' })
        .hasAttribute('disabled'),
    ).toBe(false)
  })

  it('the pager walks the sequence: the front’s Previous is the Cover, its Next the first spread (P36b)', () => {
    act(() => {
      openEndpaper('front')
    })
    render(<EndpaperScreen side="front" />)
    const previous = screen.getByRole('button', { name: 'Previous spread' })
    expect(previous.hasAttribute('disabled')).toBe(false)
    fireEvent.click(previous)
    expect(getView().view).toBe('cover')
    act(() => {
      openEndpaper('front')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Next spread' }))
    expect(getView()).toMatchObject({
      view: 'spread',
      spreadId: book().spreads[0]?.id,
    })
    expect(book().settings.endpapers.same).toBe(true)
  })

  it('← → walk, Esc goes back to the whole book; a picked photo keeps Esc its own (Q1, Q3)', () => {
    seed({ photo: true })
    act(() => {
      openEndpaper('back')
    })
    render(<EndpaperScreen side="back" />)
    // the back is the last screen: → goes nowhere
    keyDown('ArrowRight')
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'back' })
    keyDown('ArrowLeft', { shiftKey: true })
    expect(getView()).toMatchObject({ view: 'endpaper', endpaper: 'back' })
    keyDown('ArrowLeft')
    expect(getView()).toMatchObject({
      view: 'spread',
      spreadId: book().spreads.at(-1)?.id,
    })
    act(() => {
      openEndpaper('back')
    })
    // the back shows the front's photo (same on): picked, Esc lets it go and stays
    fireEvent.click(need(paper()))
    expect(ring()).not.toBeNull()
    keyDown('Escape')
    expect(ring()).toBeNull()
    expect(getView().view).toBe('endpaper')
    keyDown('Escape')
    expect(getView().view).toBe('book')
  })

  it('"Back endpaper": its notes and the switch’s words; Next is off', () => {
    render(<EndpaperScreen side="back" />)
    expect(
      screen.getByRole('button', { name: 'Back endpaper, plain' }),
    ).toBeTruthy()
    expect(notes()).toEqual([
      'The last leaf of the book',
      'Glued inside the back cover',
    ])
    expect(screen.getByText('Back endpaper')).toBeTruthy()
    expect(screen.getByText('Same as front endpaper')).toBeTruthy()
    expect(
      screen
        .getByRole('button', { name: 'Next spread' })
        .hasAttribute('disabled'),
    ).toBe(true)
  })

  it('"Plain, the blue book": the words at full strength in ink; a light book: ink at 62 %', () => {
    seed({ colour: '#1f5a73' })
    render(<EndpaperScreen side="front" />)
    expect(paper()?.style.background).toMatch(/#5e889a|rgb\(94, 136, 154\)/)
    expect(words()?.getAttribute('data-tone')).toBe('ink')
    expect(words()?.hasAttribute('data-full')).toBe(true)
    cleanup()
    seed({ colour: '#eee6df' })
    render(<EndpaperScreen side="front" />)
    expect(words()?.getAttribute('data-tone')).toBe('ink')
    expect(words()?.hasAttribute('data-full')).toBe(false)
  })
})

describe('EndpaperScreen: the photo across the sheet (N2)', () => {
  beforeEach(() => {
    seed({ photo: true })
    clearToasts()
  })
  afterEach(() => {
    cleanup()
    resetBookStore()
    clearToasts()
  })

  it('"With a photo": the photo lies across the sheet under the fold; no words', () => {
    render(<EndpaperScreen side="front" />)
    const sheet = screen.getByRole('button', { name: 'Front endpaper, photo' })
    const photo = sheet.querySelector<HTMLElement>('.pk-endphoto')
    expect(photo?.style.transform).toBe('translate(0.000%, 0.000%) scale(1)')
    expect(sheet.lastElementChild?.className).toContain('pk-endsheet-fold')
    expect(words()).toBeNull()
    expect(document.querySelector('.pk-endphoto-sel')).toBeNull()
  })

  it('"With a photo, selected": a click puts the ring and the bar on; the zoom reads in the photo', () => {
    render(<EndpaperScreen side="front" />)
    fireEvent.click(paper() ?? document.body)
    expect(document.querySelector('.pk-endphoto-ring')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Caption' })).toBeNull()
  })

  it('Zoom: a key on the bar is a step each (cover-zoom-undo-steps)', () => {
    render(<EndpaperScreen side="front" />)
    fireEvent.click(paper() ?? document.body)
    const zoom = screen.getByRole('slider', { name: 'Zoom' })
    zoom.focus()
    fireEvent.keyDown(zoom, { key: 'ArrowRight' })
    fireEvent.keyUp(zoom, { key: 'ArrowRight' })
    fireEvent.keyDown(zoom, { key: 'ArrowRight' })
    fireEvent.keyUp(zoom, { key: 'ArrowRight' })
    expect(paintedScale()).toBeCloseTo(1.1)
    act(() => {
      undoBook()
    })
    expect(paintedScale()).toBeCloseTo(1.05)
  })

  it('Enter on the sheet selects too; a drag on the ring moves the photo', () => {
    render(<EndpaperScreen side="front" />)
    fireEvent.keyDown(paper() ?? document.body, { key: 'Enter' })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Rotate' }))
    })
    expect(book().endpapers.front.crop?.quarterTurns).toBe(1)
    zoomFront()
    const r = need(document.querySelector<HTMLElement>('.pk-endphoto-ring'))
    r.setPointerCapture = () => undefined
    r.getBoundingClientRect = () => new DOMRect(0, 0, 560, 210)
    fireEvent.pointerDown(r, {
      button: 0,
      pointerId: 1,
      clientX: 10,
      clientY: 10,
    })
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 11, clientY: 10 })
    expect(r.hasAttribute('data-moving')).toBe(false)
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 10, clientY: 60 })
    expect(r.hasAttribute('data-moving')).toBe(true)
    fireEvent.pointerUp(r, { pointerId: 1, clientX: 10, clientY: 60 })
    expect(r.hasAttribute('data-moving')).toBe(false)
    // the turned photo stands taller than the sheet: the drag down moved it
    expect(book().endpapers.front.crop?.center.y).toBeLessThan(0.5)
  })

  it('"Photo removed": Remove leaves the plain sheet, the toast and the focus on the sheet', () => {
    render(<EndpaperScreen side="front" />)
    fireEvent.click(paper() ?? document.body)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    })
    expect(book().endpapers.front).toEqual({})
    expect(screen.getByRole('button', { name: 'Front endpaper, plain' })).toBe(
      document.activeElement,
    )
    expect(words()).not.toBeNull()
    expect(editorToasts.visible[0]?.text).toBe(
      'Photo removed from the endpaper',
    )
  })

  it('N5: a photo on the endpapers carries no tick in the tray', () => {
    expect(book().endpapers.front.assetId).toBe('a1')
    expect(spreadPlacedIds(book().spreads).has('a1')).toBe(false)
  })
})

describe('EndpaperScreen: the switch (N3)', () => {
  afterEach(() => {
    cleanup()
    resetBookStore()
  })

  it('"Switch off: the back differs": the back keeps its own; the switch is one undo step', () => {
    seed({ photo: true })
    render(<EndpaperScreen side="back" />)
    // same on: the back shows the front’s photo
    expect(
      screen.getByRole('button', { name: 'Back endpaper, photo' }),
    ).toBeTruthy()
    act(() => {
      fireEvent.click(sameSwitch())
    })
    expect(book().settings.endpapers.same).toBe(false)
    expect(sameSwitch()).toHaveProperty('checked', false)
    act(() => {
      undoBook()
    })
    expect(book().settings.endpapers.same).toBe(true)
    cleanup()

    seed({ photo: true, same: false })
    render(<EndpaperScreen side="back" />)
    expect(
      screen.getByRole('button', { name: 'Back endpaper, plain' }),
    ).toBeTruthy()
    expect(sameSwitch()).toHaveProperty('checked', false)
  })
})

describe('EndpaperScreen: the table, the picture, the gestures', () => {
  let size = { w: 1440, h: 900 }
  const observers: {
    read: () => void
    observe: unknown
    disconnect: unknown
  }[] = []
  beforeEach(() => {
    seed({ photo: true })
    missing.clear()
    size = { w: 1440, h: 900 }
    observers.length = 0
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
      () => size.w,
    )
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(
      () => size.h,
    )
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn()
        disconnect = vi.fn()
        constructor(public read: () => void) {
          observers.push(this)
        }
      },
    )
  })
  afterEach(() => {
    cleanup()
    end()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(document, 'elementFromPoint')
    resetBookStore()
  })

  const sheetBox = () =>
    need(document.querySelector<HTMLElement>('.pk-endsheet')).style
  const img = () =>
    need(document.querySelector<HTMLImageElement>('.pk-endphoto img'))
  const ring = () =>
    need(document.querySelector<HTMLElement>('.pk-endphoto-ring'))

  it('measures the table: the sheet at a spread’s place, again on a resize, unobserved on leaving', () => {
    const { unmount } = render(<EndpaperScreen side="front" />)
    expect(sheetBox()).toMatchObject({
      left: '28px',
      top: '153px',
      width: '1384px',
      height: '519px',
    })
    const [ro] = observers
    expect(ro?.observe).toHaveBeenCalledWith(
      document.querySelector('.pk-endtable'),
    )
    size = { w: 1000, h: 900 }
    act(() => {
      ro?.read()
    })
    expect(sheetBox().width).toBe('944px')
    unmount()
    expect(ro?.disconnect).toHaveBeenCalled()
  })

  it('the picture: cached, whole, not draggable; a quarter turn stands it in its turned place, a half turn turns it', () => {
    render(<EndpaperScreen side="front" />)
    expect(img().getAttribute('src')).toMatch(/^blob:/)
    expect(img().getAttribute('draggable')).toBe('false')
    expect(img().getAttribute('style')).toBe('object-position: 50% 50%;')
    act(() => {
      fireEvent.keyDown(need(paper()), { key: ' ' })
    })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Rotate' }))
    })
    // happy-dom drops the container units; the place and the turn stay
    expect(img().getAttribute('style')).toBe(
      'object-position: 50% 50%; left: 50%; top: 50%; translate: -50% -50%; rotate: 90deg;',
    )
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Rotate' }))
    })
    expect(img().getAttribute('style')).toBe(
      'object-position: 50% 50%; rotate: 180deg;',
    )
  })

  it('a moved photo: its crop moves the picture in % of the sheet', () => {
    const twice = (times: number) => {
      const zoom = times
      return { zoom, center: { x: 0.4, y: 0.5 } }
    }
    act(() => {
      const next = applyBookOp(book(), {
        type: 'setEndpaperCrop',
        side: 'front',
        crop: twice(2),
      })
      resetBookStore({
        book: next,
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
    })
    render(<EndpaperScreen side="front" />)
    const transform = need(document.querySelector<HTMLElement>('.pk-endphoto'))
      .style.transform
    const [, x] =
      /^translate\((-?[\d.]+)%, 0\.000%\) scale\(2\)$/.exec(transform) ?? []
    expect(Number(x)).toBeGreaterThan(1)
  })

  it('keys on the sheet: Enter and Space select and are taken; others pass; the focus stays put on entry', () => {
    render(<EndpaperScreen side="front" />)
    expect(document.activeElement).not.toBe(paper())
    expect(fireEvent.keyDown(need(paper()), { key: 'a' })).toBe(true)
    expect(document.querySelector('.pk-endphoto-ring')).toBeNull()
    expect(fireEvent.keyDown(need(paper()), { key: ' ' })).toBe(false)
    expect(ring()).toBeTruthy()
  })

  it('a drag: the left button only, captured, after 4 px, its own pointer; each drag one step', () => {
    zoomFront()
    render(<EndpaperScreen side="front" />)
    fireEvent.click(need(paper()))
    const r = ring()
    const capture = vi.fn()
    r.setPointerCapture = capture
    r.getBoundingClientRect = () => new DOMRect(0, 0, 560, 210)
    fireEvent.pointerDown(r, {
      button: 2,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    })
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 0, clientY: 80 })
    expect(r.hasAttribute('data-moving')).toBe(false)
    expect(capture).not.toHaveBeenCalled()
    fireEvent.pointerDown(r, {
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    })
    expect(capture).toHaveBeenCalledWith(1)
    fireEvent.pointerMove(r, { pointerId: 2, clientX: 0, clientY: 80 })
    expect(r.hasAttribute('data-moving')).toBe(false)
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 0, clientY: 4 })
    expect(r.hasAttribute('data-moving')).toBe(true)
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 0, clientY: 60 })
    const far = book().endpapers.front.crop?.center.y
    // back to 2 px from the start: the photo follows (the 4 px is the start's only)
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 0, clientY: 2 })
    const near = book().endpapers.front.crop?.center.y
    expect(near).not.toBe(far)
    fireEvent.pointerUp(r, { pointerId: 2 })
    expect(r.hasAttribute('data-moving')).toBe(true)
    fireEvent.pointerUp(r, { pointerId: 1 })
    expect(r.hasAttribute('data-moving')).toBe(false)
    // a second drag is a second step
    fireEvent.pointerDown(r, {
      button: 0,
      pointerId: 3,
      clientX: 0,
      clientY: 0,
    })
    fireEvent.pointerMove(r, { pointerId: 3, clientX: 0, clientY: 60 })
    fireEvent.pointerUp(r, { pointerId: 3 })
    act(() => {
      undoBook()
    })
    expect(book().endpapers.front.crop?.center.y).toBe(near)
  })

  it('a missing file does not move; its bar keeps Replace and Remove', () => {
    missing.add('a1')
    render(<EndpaperScreen side="front" />)
    fireEvent.click(need(paper()))
    const r = ring()
    r.setPointerCapture = () => undefined
    r.getBoundingClientRect = () => new DOMRect(0, 0, 560, 210)
    const before = book().endpapers.front.crop
    fireEvent.pointerDown(r, {
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    })
    fireEvent.pointerMove(r, { pointerId: 1, clientX: 0, clientY: 80 })
    fireEvent.pointerUp(r, { pointerId: 1 })
    expect(book().endpapers.front.crop).toEqual(before)
    expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy()
  })

  it('a tray photo released on the sheet lies across it', () => {
    seed()
    render(<EndpaperScreen side="front" />)
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => paper(),
    })
    start({ kind: 'photos', assetIds: ['b2'] })
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', { clientX: 5, clientY: 5 }),
      )
    })
    expect(book().endpapers.front.assetId).toBe('b2')
    expect(
      screen.getByRole('button', { name: 'Front endpaper, photo' }),
    ).toBeTruthy()
  })
})

describe('EndpaperScreen carry status (M290)', () => {
  beforeEach(() => {
    seed()
  })
  afterEach(() => {
    act(() => {
      end()
    })
    cleanup()
    resetBookStore()
  })

  it.each(['front', 'back'] as const)(
    'the %s sheet: a tray photo carried says the kit’s endpaper sentence',
    (side) => {
      render(<EndpaperScreen side={side} />)
      expect(document.querySelector('.pk-status')).toBeNull()
      act(() => {
        start({ kind: 'photos', assetIds: ['b2'] })
      })
      expect(screen.getByRole('status').textContent).toBe(
        'Drop on the endpaper to lay the photo across it',
      )
    },
  )
})
