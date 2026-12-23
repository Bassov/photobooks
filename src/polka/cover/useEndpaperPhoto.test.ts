import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyBookOp, type Book } from '../../core'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import { suspendEditorKeys } from '../../editor/editorKeysGate'
import { end, getCarry, over, start } from '../editor/state/carry'
import { clearToasts, editorToasts } from '../editor/state/toasts'
import type { EndpaperSide } from './endpaperModel'
import { useBook } from './useCoverPicture'
import {
  dropAt,
  ENDPAPER_REMOVED,
  setSame,
  SHEET,
  useEndpaperDrop,
  useEndpaperPhoto,
} from './useEndpaperPhoto'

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

/** A 280 × 210 book with `a1` (3000 × 2000) and `b2` (2000 × 3000) in the tray; `a1` across the front endpaper
 *  (and the back, `same` on) unless `photo` is false. */
function seed(options: { photo?: boolean; same?: boolean } = {}): void {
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
  if (options.same === false)
    book = applyBookOp(book, { type: 'setEndpapersSame', same: false })
  if (options.photo !== false)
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

function mount(side: EndpaperSide = 'front') {
  return renderHook(() => useEndpaperPhoto(useBook(), side))
}

const ends = () => getBookStoreSnapshot().book.endpapers
const sameNow = () => getBookStoreSnapshot().book.settings.endpapers.same
/** The front crop's zoom, destructured (the polka tree's T3 reads a dotted zoom as the interface's size). */
function zoomNow(): number | undefined {
  const { zoom } = ends().front.crop ?? {}
  return zoom
}
const PLACE = { width: 560, height: 210 }
const key = (k: string) => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k }))
  })
}

describe('useEndpaperPhoto', () => {
  beforeEach(() => {
    seed()
    clearToasts()
  })
  afterEach(() => {
    cleanup()
    resetBookStore()
    clearToasts()
  })

  it('a click selects the photo; a plain sheet has nothing to select', () => {
    const { result } = mount()
    expect(result.current).toMatchObject({
      can: true,
      selected: false,
      percent: 100,
      on: null,
      missing: false,
    })
    act(() => {
      result.current.select()
    })
    expect(result.current.selected).toBe(true)
    act(() => {
      result.current.letGo()
    })
    expect(result.current.selected).toBe(false)

    seed({ photo: false })
    const plain = mount()
    act(() => {
      plain.result.current.select()
    })
    expect(plain.result.current).toMatchObject({ can: false, selected: false })
  })

  it('the zoom is one Crop photo step per run, clamped to the sheet', () => {
    const { result } = mount()
    act(() => {
      result.current.zoomTo(150)
    })
    act(() => {
      result.current.zoomTo(200)
    })
    expect(zoomNow()).toBe(2)
    expect(result.current.percent).toBe(200)
    // same on: the back takes the crop too
    expect(ends().back.crop).toEqual(ends().front.crop)
    act(() => {
      undoBook()
    })
    expect(zoomNow()).toBe(1)
  })

  it('a drag moves the photo against the whole sheet, one step; the next drag is another', () => {
    const { result } = mount()
    act(() => {
      result.current.zoomTo(200)
      result.current.release()
    })
    const from = result.current.press()
    act(() => {
      result.current.drag(from, 56, 0, PLACE)
    })
    act(() => {
      result.current.drag(from, 112, 0, PLACE)
      result.current.release()
    })
    const center = ends().front.crop?.center
    expect(center?.x).toBeLessThan(0.5)
    expect(center?.y).toBe(0.5)
    act(() => {
      undoBook()
    })
    expect(ends().front.crop?.center).toEqual({ x: 0.5, y: 0.5 })
    expect(zoomNow()).toBe(2)
  })

  it('Rotate turns the photo a quarter, one step', () => {
    const { result } = mount()
    act(() => {
      result.current.rotate()
    })
    expect(ends().front.crop?.quarterTurns).toBe(1)
    act(() => {
      undoBook()
    })
    expect(ends().front.crop?.quarterTurns ?? 0).toBe(0)
  })

  it('Remove gives the plain sheet back with the toast; its Undo lays the photo back', () => {
    const { result } = mount()
    act(() => {
      result.current.select()
    })
    act(() => {
      result.current.remove()
    })
    expect(ends().front).toEqual({})
    expect(ends().back).toEqual({})
    expect(result.current).toMatchObject({ selected: false, removed: 1 })
    const toast = editorToasts.visible[0]
    expect(toast?.text).toBe(ENDPAPER_REMOVED)
    expect(toast?.action?.label).toBe('Undo')
    const undo = toast?.action?.onAction ?? (() => undefined)
    act(() => {
      undo()
    })
    expect(ends().front.assetId).toBe('a1')
    // a photo already gone is not removed again
    act(() => {
      undoBook()
    })
    act(() => {
      result.current.remove()
      result.current.remove()
    })
    expect(result.current.removed).toBe(2)
  })

  it('Esc switches Replace off, then lets go; Del removes; a press on the table off the sheet lets go', () => {
    const { result } = mount()
    act(() => {
      result.current.select()
      result.current.setOn('replace')
    })
    expect(result.current.on).toBe('replace')
    key('Escape')
    expect(result.current).toMatchObject({ on: null, selected: true })
    key('Escape')
    expect(result.current.selected).toBe(false)

    const table = document.body.appendChild(document.createElement('div'))
    table.className = 'pk-endtable'
    table.innerHTML = '<div class="pk-endsheet"><i></i></div><b></b>'
    act(() => {
      result.current.select()
    })
    act(() => {
      table
        .querySelector('i')
        ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    })
    expect(result.current.selected).toBe(true)
    act(() => {
      table
        .querySelector('b')
        ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    })
    expect(result.current.selected).toBe(false)
    table.remove()

    act(() => {
      result.current.select()
    })
    key('Delete')
    expect(ends().front).toEqual({})
  })

  it('the back with same on shows the front’s photo; off, its own', () => {
    expect(mount('back').result.current.can).toBe(true)
    seed({ same: false })
    expect(mount('back').result.current.can).toBe(false)
  })
})

describe('setSame', () => {
  beforeEach(() => {
    seed({ photo: false })
  })
  afterEach(() => {
    resetBookStore()
  })

  it('the switch is one undo step', () => {
    expect(sameNow()).toBe(true)
    setSame(false)
    expect(sameNow()).toBe(false)
    undoBook()
    expect(sameNow()).toBe(true)
  })
})

describe('the sheet as a drop place', () => {
  let sheet: HTMLElement
  let under: Element | null
  beforeEach(() => {
    seed({ photo: false })
    sheet = document.body.appendChild(document.createElement('div'))
    sheet.className = 'pk-endsheet-paper'
    sheet.innerHTML = '<i></i>'
    under = null
    // happy-dom has no hit test: the test says what lies under the pointer
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: vi.fn(() => under),
    })
  })
  afterEach(() => {
    cleanup()
    end()
    sheet.remove()
    Reflect.deleteProperty(document, 'elementFromPoint')
    resetBookStore()
  })
  const pointer = (type: 'pointermove' | 'pointerup') => {
    act(() => {
      window.dispatchEvent(new PointerEvent(type, { clientX: 5, clientY: 5 }))
    })
  }

  it('dropAt is the carried photos over the sheet only', () => {
    under = sheet.querySelector('i')
    expect(dropAt(5, 5)).toBeNull()
    start({ kind: 'spread', spreadId: 's1' })
    expect(dropAt(5, 5)).toBeNull()
    start({ kind: 'photos', assetIds: ['b2'] })
    expect(dropAt(5, 5)).toEqual(['b2'])
    under = document.body
    expect(dropAt(5, 5)).toBeNull()
  })

  it('a carried photo lights the sheet; released there it lies across both sides (same on), one step', () => {
    renderHook(() => {
      useEndpaperDrop('front')
    })
    start({ kind: 'photos', assetIds: ['b2', 'a1'] })
    under = sheet.querySelector('i')
    pointer('pointermove')
    expect(document.querySelector(SHEET)?.hasAttribute('data-target')).toBe(
      true,
    )
    under = null
    pointer('pointermove')
    expect(sheet.hasAttribute('data-target')).toBe(false)
    under = sheet
    pointer('pointermove')
    pointer('pointerup')
    expect(sheet.hasAttribute('data-target')).toBe(false)
    expect(ends().front.assetId).toBe('b2')
    expect(ends().back.assetId).toBe('b2')
    expect(getCarry().what).toBeNull()
    undoBook()
    expect(ends().front.assetId).toBeUndefined()
  })

  it('same off: the drop lies on its own side; a release off the sheet lays nothing', () => {
    seed({ photo: false, same: false })
    renderHook(() => {
      useEndpaperDrop('back')
    })
    start({ kind: 'photos', assetIds: ['a1'] })
    pointer('pointerup')
    expect(ends().back.assetId).toBeUndefined()
    expect(getCarry().what).not.toBeNull()
    under = sheet
    pointer('pointerup')
    expect(ends().back.assetId).toBe('a1')
    expect(ends().front.assetId).toBeUndefined()
  })

  it('the carry’s end puts the light out', () => {
    renderHook(() => {
      useEndpaperDrop('front')
    })
    start({ kind: 'photos', assetIds: ['a1'] })
    under = sheet
    pointer('pointermove')
    expect(sheet.hasAttribute('data-target')).toBe(true)
    act(() => {
      end()
    })
    expect(sheet.hasAttribute('data-target')).toBe(false)
  })

  it('a carry that only moves keeps the light; a release off the sheet puts it out and lays nothing', () => {
    renderHook(() => {
      useEndpaperDrop('front')
    })
    start({ kind: 'photos', assetIds: ['a1'] })
    under = sheet
    pointer('pointermove')
    act(() => {
      over({ kind: 'tray' })
    })
    expect(sheet.hasAttribute('data-target')).toBe(true)
    under = null
    pointer('pointerup')
    expect(sheet.hasAttribute('data-target')).toBe(false)
    expect(ends().front.assetId).toBeUndefined()
  })

  it('an empty carry released on the sheet takes nothing off it', () => {
    seed()
    renderHook(() => {
      useEndpaperDrop('front')
    })
    start({ kind: 'photos', assetIds: [] })
    under = sheet
    pointer('pointerup')
    expect(ends().front.assetId).toBe('a1')
    expect(getCarry().what).toBeNull()
  })

  it('follows the screen’s side; gone with the screen', () => {
    seed({ photo: false, same: false })
    const { rerender, unmount } = renderHook(
      ({ side }: { side: EndpaperSide }) => {
        useEndpaperDrop(side)
      },
      { initialProps: { side: 'front' as EndpaperSide } },
    )
    rerender({ side: 'back' })
    start({ kind: 'photos', assetIds: ['b2'] })
    under = sheet
    pointer('pointerup')
    expect(ends().back.assetId).toBe('b2')
    expect(ends().front.assetId).toBeUndefined()
    start({ kind: 'photos', assetIds: ['a1'] })
    pointer('pointermove')
    unmount()
    expect(sheet.hasAttribute('data-target')).toBe(false)
    pointer('pointermove')
    pointer('pointerup')
    expect(sheet.hasAttribute('data-target')).toBe(false)
    expect(ends().back.assetId).toBe('b2')
  })
})

describe('useEndpaperPhoto: the picture and the keys', () => {
  beforeEach(() => {
    seed()
    missing.clear()
    clearToasts()
  })
  afterEach(() => {
    cleanup()
    resetBookStore()
    clearToasts()
  })

  /** A key on `target` (the window by default); the event, to read whether it was taken. */
  const fire = (k: string, target: EventTarget = window, taken = false) => {
    const e = new KeyboardEvent('keydown', {
      key: k,
      bubbles: true,
      cancelable: true,
    })
    if (taken) e.preventDefault()
    act(() => {
      target.dispatchEvent(e)
    })
    return e
  }

  it('the photo’s cached picture; a plain sheet asks for none; a missing file says so', () => {
    expect(mount().result.current).toMatchObject({
      src: expect.stringMatching(/^blob:/) as unknown,
      missing: false,
    })
    missing.add('a1')
    expect(mount().result.current.missing).toBe(true)
    seed({ photo: false })
    expect(mount().result.current).toMatchObject({
      src: undefined,
      missing: false,
    })
  })

  it('a plain sheet clicked, then a photo laid: not selected', () => {
    seed({ photo: false })
    const { result } = mount()
    act(() => {
      result.current.select()
    })
    act(() => {
      seed()
    })
    expect(result.current).toMatchObject({ can: true, selected: false })
  })

  it('letting go switches Replace off; Remove’s Undo brings the photo back let go', () => {
    const { result } = mount()
    act(() => {
      result.current.select()
      result.current.setOn('replace')
    })
    act(() => {
      result.current.letGo()
    })
    expect(result.current.on).toBeNull()
    act(() => {
      result.current.select()
    })
    act(() => {
      result.current.remove()
    })
    act(() => {
      undoBook()
    })
    expect(ends().front.assetId).toBe('a1')
    expect(result.current.selected).toBe(false)
  })

  it('a zoom after a release is another step', () => {
    const { result } = mount()
    act(() => {
      result.current.zoomTo(150)
    })
    act(() => {
      result.current.release()
    })
    act(() => {
      result.current.zoomTo(200)
    })
    act(() => {
      undoBook()
    })
    expect(zoomNow()).toBe(1.5)
  })

  it('keys: taken only while selected; Esc and Del take the key; a field keeps Del; a key taken before is left', () => {
    const { result, unmount } = mount()
    expect(fire('Delete').defaultPrevented).toBe(false)
    expect(ends().front.assetId).toBe('a1')
    act(() => {
      result.current.select()
    })
    fire('Escape', window, true)
    expect(result.current.selected).toBe(true)
    fire('a')
    expect(result.current.selected).toBe(true)
    const input = document.body.appendChild(document.createElement('input'))
    fire('Delete', input)
    expect(ends().front.assetId).toBe('a1')
    input.remove()
    expect(fire('Escape').defaultPrevented).toBe(true)
    expect(result.current.selected).toBe(false)
    act(() => {
      result.current.select()
    })
    const off = document.body.appendChild(document.createElement('p'))
    act(() => {
      off.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    })
    expect(result.current.selected).toBe(true)
    off.remove()
    expect(fire('Backspace').defaultPrevented).toBe(true)
    expect(ends().front).toEqual({})
    act(() => {
      undoBook()
    })
    act(() => {
      result.current.select()
    })
    unmount()
    fire('Delete')
    expect(ends().front.assetId).toBe('a1')
  })

  it('keys: under a screen over the editor Esc and Del are left', () => {
    const { result } = mount()
    act(() => {
      result.current.select()
    })
    const resume = suspendEditorKeys()
    expect(fire('Delete').defaultPrevented).toBe(false)
    expect(fire('Escape').defaultPrevented).toBe(false)
    resume()
    expect(result.current.selected).toBe(true)
    expect(ends().front.assetId).toBe('a1')
  })
})
