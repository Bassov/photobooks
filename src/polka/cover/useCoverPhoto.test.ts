import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyBookOp, type Book } from '../../core'
import { makeBookWithAsset } from '../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import {
  cancelReplace,
  choose,
  getReplace,
  replaceIn,
} from '../editor/state/replace'
import { clearToasts, editorToasts } from '../editor/state/toasts'
import { suspendEditorKeys } from '../../editor/editorKeysGate'
import { coverOf, type CoverPicture } from './coverModel'
import { useBook } from './useCoverPicture'
import { REMOVED, useCoverPhoto } from './useCoverPhoto'

const SHOWN: CoverPicture = { src: 'blob:cover', missing: false }

/** A 280 × 210 book whose front holds `a1` (3000 × 2000); `b2` waits in the gallery. */
function seed(
  options: { photo?: boolean; design?: 'type' | 'photo' } = {},
): void {
  let book: Book = makeBookWithAsset('a1')
  book = {
    ...book,
    assets: {
      a1: { ...book.assets.a1, widthPx: 3000, heightPx: 2000 },
      b2: { ...book.assets.a1, widthPx: 2000, heightPx: 3000 },
    },
    gallery: ['a1', 'b2'],
  }
  book = applyBookOp(book, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  if (options.photo !== false)
    book = applyBookOp(book, { type: 'setCoverPhoto', assetId: 'a1' })
  if (options.design)
    book = applyBookOp(book, {
      type: 'setCoverStyle',
      patch: { design: options.design },
    })
  resetBookStore({
    book,
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

function mount(picture: CoverPicture = SHOWN) {
  return renderHook(() => {
    const book = useBook()
    return useCoverPhoto(book, coverOf(book, picture))
  })
}

const front = () => getBookStoreSnapshot().book.cover.front
/** The front crop's zoom, destructured (the polka tree's T3 reads a dotted zoom as the interface's size). */
function zoomNow(): number | undefined {
  const { zoom } = front().crop ?? {}
  return zoom
}
const PLACE = { width: 280, height: 210 }

describe('useCoverPhoto', () => {
  beforeEach(() => {
    seed()
  })
  afterEach(() => {
    cleanup()
    cancelReplace()
    clearToasts()
    resetBookStore()
  })

  it('selects a photo on the front and lets it go', () => {
    const { result } = mount()
    expect(result.current).toMatchObject({
      can: true,
      selected: false,
      missing: false,
      percent: 100,
      on: null,
      removed: 0,
    })
    act(() => {
      result.current.select()
    })
    expect(result.current.selected).toBe(true)
    act(() => {
      result.current.letGo()
    })
    expect(result.current.selected).toBe(false)
  })

  it('has nothing to select on a bare front or a Type only cover', () => {
    seed({ photo: false })
    const bare = mount()
    act(() => {
      bare.result.current.select()
    })
    expect(bare.result.current).toMatchObject({ can: false, selected: false })
    bare.unmount()
    seed({ design: 'type' })
    expect(mount().result.current.can).toBe(false)
  })

  it('selects a missing file too', () => {
    const { result } = mount({ src: undefined, missing: true })
    act(() => {
      result.current.select()
    })
    expect(result.current).toMatchObject({ selected: true, missing: true })
  })

  it('a drag is one Crop photo step; an undo restores the crop and keeps the photo selected', () => {
    const { result } = mount()
    act(() => {
      result.current.select()
    })
    const from = result.current.press()
    act(() => {
      result.current.zoomTo(200)
    })
    const zoomed = front().crop
    expect(zoomNow()).toBe(2)
    act(() => {
      result.current.release()
    })
    const start = result.current.press()
    expect(start).toEqual(zoomed)
    act(() => {
      result.current.drag(start, 14, 0, PLACE)
    })
    act(() => {
      result.current.drag(start, 28, 0, PLACE)
    })
    const moved = front().crop
    expect(moved?.center.x).toBeLessThan(zoomed?.center.x ?? 0)
    act(() => {
      result.current.release()
    })
    act(() => {
      undoBook()
    })
    expect(front().crop).toEqual(zoomed)
    expect(result.current.selected).toBe(true)
    act(() => {
      undoBook()
    })
    expect(front().crop).toEqual(from)
  })

  it('a zoom run is one step', () => {
    const { result } = mount()
    act(() => {
      result.current.zoomTo(150)
    })
    act(() => {
      result.current.zoomTo(250)
    })
    expect(result.current.percent).toBe(250)
    act(() => {
      undoBook()
    })
    expect(zoomNow()).toBe(1)
  })

  it('a drag after a release is a new step', () => {
    const { result } = mount()
    act(() => {
      result.current.zoomTo(300)
    })
    act(() => {
      result.current.drag(result.current.press(), 30, 0, PLACE)
    })
    act(() => {
      undoBook()
    })
    expect(zoomNow()).toBe(3)
  })

  it('Rotate turns the photo a quarter, its own step', () => {
    const { result } = mount()
    act(() => {
      result.current.rotate()
    })
    expect(front().crop?.quarterTurns).toBe(1)
    act(() => {
      undoBook()
    })
    expect(front().crop?.quarterTurns).toBeUndefined()
  })

  it('Replace on: a tray choice is the cover photo, the photo stays selected; off cancels', () => {
    const { result } = mount()
    act(() => {
      result.current.select()
    })
    act(() => {
      result.current.setOn('replace')
    })
    expect(getReplace().on).toEqual({ cover: true })
    expect(result.current.on).toBe('replace')
    act(() => {
      choose('b2')
    })
    expect(front().assetId).toBe('b2')
    expect(result.current).toMatchObject({ on: null, selected: true })
    act(() => {
      result.current.setOn('replace')
    })
    act(() => {
      result.current.setOn(null)
    })
    expect(getReplace().on).toBeNull()
  })

  it('Remove leaves the front bare, says so with Undo, and counts the removal', () => {
    const { result } = mount()
    act(() => {
      result.current.select()
    })
    act(() => {
      result.current.remove()
    })
    expect(front().assetId).toBeUndefined()
    expect(result.current).toMatchObject({
      can: false,
      selected: false,
      removed: 1,
    })
    const toast = editorToasts.visible[0]
    expect(toast?.text).toBe(REMOVED)
    expect(toast?.action?.label).toBe('Undo')
    const undo = toast?.action?.onAction ?? (() => undefined)
    act(() => {
      undo()
    })
    expect(front().assetId).toBe('a1')
    // nothing to remove: no step, no toast
    seed({ photo: false })
    const ids = () => editorToasts.visible.map((t) => t.id)
    const before = ids()
    act(() => {
      result.current.remove()
    })
    expect(ids()).toEqual(before)
    expect(result.current.removed).toBe(1)
  })

  it('Esc turns Replace off, then lets go; Del removes, but not while typing', () => {
    const { result } = mount()
    act(() => {
      result.current.select()
    })
    act(() => {
      result.current.setOn('replace')
    })
    const key = (k: string, target: EventTarget = window) => {
      act(() => {
        target.dispatchEvent(
          new KeyboardEvent('keydown', { key: k, bubbles: true }),
        )
      })
    }
    key('Escape')
    expect(getReplace().on).toBeNull()
    expect(result.current.selected).toBe(true)
    key('Escape')
    expect(result.current.selected).toBe(false)
    act(() => {
      result.current.select()
    })
    const field = document.body.appendChild(document.createElement('input'))
    key('Backspace', field)
    expect(front().assetId).toBe('a1')
    field.remove()
    key('Delete')
    expect(front().assetId).toBeUndefined()
  })

  it('under a screen over the editor Esc and Del do nothing', () => {
    const { result } = mount()
    act(() => {
      result.current.select()
    })
    const resume = suspendEditorKeys()
    for (const k of ['Delete', 'Escape']) {
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: k }))
      })
    }
    resume()
    expect(result.current.selected).toBe(true)
    expect(front().assetId).toBe('a1')
  })

  it('a press on the table outside the front lets go; on the front it stays', () => {
    const table = document.body.appendChild(document.createElement('div'))
    table.className = 'pk-coverset-table'
    table.innerHTML =
      '<div class="pk-coverset-face" data-face="front"><i></i></div><div class="pk-coverset-face" data-face="back"></div>'
    const { result } = mount()
    act(() => {
      result.current.select()
    })
    const press = (el: Element | null) => {
      act(() => {
        el?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      })
    }
    press(table.querySelector('i'))
    press(document.body)
    expect(result.current.selected).toBe(true)
    press(table.querySelector('[data-face="back"]'))
    expect(result.current.selected).toBe(false)
    table.remove()
  })

  it('a bare front of a saved Photo all over has nothing to select, also once a photo arrives', () => {
    seed({ photo: false, design: 'photo' })
    const { result } = mount()
    expect(result.current.can).toBe(false)
    act(() => {
      result.current.select()
    })
    act(() => {
      dispatchBookOp({ type: 'setCoverPhoto', assetId: 'b2' })
    })
    expect(result.current).toMatchObject({ can: true, selected: false })
  })

  it('a frame’s Replace is not the cover’s: Replace off and leaving keep it', () => {
    const { result, unmount } = mount()
    act(() => {
      replaceIn({ spreadId: 's', frameId: 'f' })
    })
    expect(result.current.on).toBeNull()
    act(() => {
      result.current.setOn(null)
    })
    unmount()
    expect(getReplace().on).toEqual({ spreadId: 's', frameId: 'f' })
  })

  it('keys: none before a selection or after another handler; Backspace removes; other keys do nothing', () => {
    const { result } = mount()
    const key = (k: string, prevented = false) => {
      const e = new KeyboardEvent('keydown', { key: k, cancelable: true })
      if (prevented) e.preventDefault()
      act(() => {
        window.dispatchEvent(e)
      })
      return e
    }
    key('Delete')
    expect(front().assetId).toBe('a1')
    act(() => {
      result.current.select()
    })
    key('Escape', true)
    expect(result.current.selected).toBe(true)
    expect(key('a').defaultPrevented).toBe(false)
    expect(front().assetId).toBe('a1')
    expect(key('Backspace').defaultPrevented).toBe(true)
    expect(front().assetId).toBeUndefined()
  })

  it('a zoom after a release is a new step', () => {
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

  it('leaving the screen ends Replace on the cover', () => {
    const { result, unmount } = mount()
    act(() => {
      result.current.setOn('replace')
    })
    unmount()
    expect(getReplace().on).toBeNull()
  })
})
