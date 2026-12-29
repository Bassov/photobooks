import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { getBookStoreSnapshot, resetBookStore } from '../../../editor/bookStore'
import {
  resetPhotoRootSessionForTests,
  setPhotoAccessPhaseForTests,
} from '../../../editor/photoRootSession'
import {
  replaceRelinkStatuses,
  resetRelinkStore,
} from '../../../editor/relink/statusStore'
import type { TrayPhoto } from '../../kitFrame'
import { clearToasts, editorToasts } from '../state/toasts'
import {
  fileMissing,
  LEAVE_MS,
  nextTile,
  pagesOf,
  removedPhoto,
  removedText,
  useRemove,
  withLeaving,
} from './useRemove'

const photo = (id: string, placed = false): TrayPhoto => ({
  id,
  file: `${id}.jpg`,
  ratio: 1.5,
  placed,
  lowRes: false,
  taken: 0,
  alt: `${id}.jpg`,
  src: '',
})

/** a: spread 1 (pages 2–3); b: on the cover only; c, d: in no frame. */
const book = () => {
  const { cover } = makeBook()
  return makeBook({
    assets: { a: {}, b: {}, c: {}, d: {} },
    gallery: ['a', 'b', 'c', 'd'],
    cover: { ...cover, front: { ...cover.front, assetId: 'b' } },
    spreads: [
      makeSpread({ id: 's0', frames: [makeFrame({ id: 'f0' })] }),
      makeSpread({
        id: 's1',
        frames: [makeFrame({ id: 'f1', assetId: 'a' })],
      }),
      makeSpread({ id: 's2', frames: [makeFrame({ id: 'f2' })] }),
    ],
  })
}

const PHOTOS = [photo('a', true), photo('b'), photo('c'), photo('d')]

/** A strip of focusable tiles, in this order. */
function strip(ids: readonly string[]): HTMLElement {
  const root = document.createElement('div')
  for (const id of ids) {
    const tile = document.createElement('div')
    tile.dataset.photo = id
    tile.tabIndex = -1
    root.append(tile)
  }
  document.body.append(root)
  return root
}

const tileIn = (root: Element, id: string) => {
  const el = root.querySelector<HTMLElement>(`[data-photo="${id}"]`)
  if (el === null) throw new Error(`no tile ${id}`)
  return el
}

const toasts = () => editorToasts.visible.map((t) => t.text)
const gallery = () => getBookStoreSnapshot().book.gallery

beforeEach(() => {
  vi.useFakeTimers()
  resetBookStore({
    book: book(),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  vi.useRealTimers()
  clearToasts()
  resetRelinkStore()
  resetPhotoRootSessionForTests()
  resetBookStore()
  document.body.replaceChildren()
})

describe('removedText', () => {
  it('counts the photos', () => {
    expect(removedText(1)).toBe('1 photo removed from the book')
    expect(removedText(3)).toBe('3 photos removed from the book')
  })
})

describe('pagesOf', () => {
  it("names the pages of the first spread whose frame holds the photo; the cover's photo has none", () => {
    expect(pagesOf(book(), 'a')).toBe('2–3')
    expect(pagesOf(book(), 'b')).toBeNull()
    expect(pagesOf(book(), 'c')).toBeNull()
  })

  it('names a single first or last page alone', () => {
    const one = makeBook({
      spreads: [
        makeSpread({ frames: [makeFrame({ assetId: 'x' })] }),
        makeSpread({ frames: [makeFrame({ assetId: 'y' })] }),
      ],
    })
    expect(pagesOf(one, 'x')).toBe('1')
    expect(pagesOf(one, 'y')).toBe('2')
  })
})

describe('withLeaving', () => {
  it('gives the photos back as they are while nothing leaves', () => {
    expect(withLeaving(PHOTOS, [])).toBe(PHOTOS)
  })

  it('puts the leaving photos back in their places, once each', () => {
    const left = [photo('b'), photo('d')]
    const out = withLeaving(
      [photo('a', true), photo('c'), photo('d')],
      [
        { photo: left[1] ?? photo('?'), at: 3 },
        { photo: left[0] ?? photo('?'), at: 1 },
      ],
    )
    expect(out.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(out[1]).toBe(left[0])
  })

  it('puts back the earlier places first, whatever order they left in', () => {
    const out = withLeaving(
      [photo('c')],
      [
        { photo: photo('b'), at: 1 },
        { photo: photo('a'), at: 0 },
      ],
    )
    expect(out.map((p) => p.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('nextTile', () => {
  it('is the first tile after the first one leaving that stays', () => {
    const root = strip(['a', 'b', 'c', 'd'])
    expect(nextTile(root, ['b', 'c'])).toBe(tileIn(root, 'd'))
    expect(nextTile(root, ['d', 'a'])).toBe(tileIn(root, 'b'))
  })

  it('is the nearest tile before when none stays after', () => {
    const root = strip(['a', 'b', 'c', 'd'])
    expect(nextTile(root, ['c', 'd'])).toBe(tileIn(root, 'b'))
  })

  it('is none when no tile leaves, all leave or there is no strip', () => {
    const root = strip(['a', 'b'])
    expect(nextTile(root, ['x'])).toBeNull()
    expect(nextTile(root, ['a', 'b'])).toBeNull()
    expect(nextTile(null, ['a'])).toBeNull()
  })
})

describe('useRemove', () => {
  const draw = (root: HTMLElement | null = null) =>
    renderHook(({ photos }) => useRemove(photos, () => root), {
      initialProps: { photos: PHOTOS },
    })

  it('removes photos in no frame at once, in one op, with one toast and no Undo', () => {
    const { result } = draw()
    act(() => {
      result.current.remove(['c', 'b'])
    })
    expect(result.current.dialog.isOpen).toBe(false)
    expect(gallery()).toEqual(['a', 'd'])
    expect(toasts()).toEqual(['2 photos removed from the book'])
    expect(editorToasts.visible[0]?.action).toBeUndefined()
  })

  it('keeps the leaving list itself across renders: the strip keeps its cached rows', () => {
    const { result, rerender } = draw()
    const idle = result.current.leaving
    rerender({ photos: [...PHOTOS] })
    expect(result.current.leaving).toBe(idle)
    act(() => {
      result.current.remove(['c'])
    })
    const leaving = result.current.leaving
    rerender({ photos: PHOTOS.filter((p) => p.id !== 'c') })
    expect(result.current.leaving).toBe(leaving)
  })

  it('keeps the tiles as leaving for 240 ms, then lets them go', () => {
    const { result, rerender } = draw()
    act(() => {
      result.current.remove(['c'])
    })
    rerender({ photos: PHOTOS.filter((p) => p.id !== 'c') })
    expect(result.current.leaving).toEqual(['c'])
    expect(result.current.photos.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd'])
    act(() => {
      vi.advanceTimersByTime(LEAVE_MS - 1)
    })
    expect(result.current.leaving).toEqual(['c'])
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(result.current.leaving).toEqual([])
    expect(result.current.photos.map((p) => p.id)).toEqual(['a', 'b', 'd'])
  })

  it('puts focus on the next tile once the focused tile left', () => {
    const root = strip(['a', 'b', 'c', 'd'])
    const { result } = draw(root)
    tileIn(root, 'c').focus()
    act(() => {
      result.current.remove(['c'])
    })
    tileIn(root, 'c').remove()
    expect(document.activeElement).toBe(document.body)
    act(() => {
      vi.advanceTimersByTime(LEAVE_MS)
    })
    expect(document.activeElement).toBe(tileIn(root, 'd'))
  })

  it('leaves focus where it went meanwhile', () => {
    const root = strip(['a', 'b', 'c', 'd'])
    const { result } = draw(root)
    act(() => {
      result.current.remove(['c'])
    })
    tileIn(root, 'a').focus()
    act(() => {
      vi.advanceTimersByTime(LEAVE_MS)
    })
    expect(document.activeElement).toBe(tileIn(root, 'a'))
  })

  it('asks first when a photo is in a frame; Cancel changes nothing', () => {
    const { result } = draw()
    act(() => {
      result.current.remove(['a', 'c'])
    })
    expect(result.current.dialog).toMatchObject({
      isOpen: true,
      photos: [{ pages: '2–3' }, { pages: null }],
    })
    act(() => {
      result.current.dialog.onOpenChange(true)
    })
    expect(result.current.dialog.isOpen).toBe(true)
    act(() => {
      result.current.dialog.onOpenChange(false)
    })
    expect(result.current.dialog).toMatchObject({ isOpen: false, photos: [] })
    expect(gallery()).toEqual(['a', 'b', 'c', 'd'])
    expect(toasts()).toEqual([])
  })

  it('tells the question which photos’ files are missing; a folder waiting for access holds its files', () => {
    replaceRelinkStatuses(
      new Map([
        ['a', 'missing'],
        ['c', 'ok'],
      ]),
    )
    const { result } = draw()
    act(() => {
      result.current.remove(['a', 'c'])
    })
    expect(result.current.dialog.photos).toStrictEqual([
      { pages: '2–3', missing: true },
      { pages: null },
    ])
    expect(fileMissing('a')).toBe(true)
    expect(fileMissing('c')).toBe(false)
    expect(fileMissing('d')).toBe(false)
    setPhotoAccessPhaseForTests('permission-required', 'Trip')
    expect(fileMissing('a')).toBe(false)
    expect(removedPhoto(getBookStoreSnapshot().book, 'a')).toStrictEqual({
      pages: '2–3',
    })
  })

  it('removes the asked photos once confirmed: their frames empty', () => {
    const { result } = draw()
    act(() => {
      result.current.remove(['a', 'c'])
    })
    act(() => {
      result.current.dialog.onConfirm()
    })
    expect(result.current.dialog.isOpen).toBe(false)
    expect(gallery()).toEqual(['b', 'd'])
    expect(
      getBookStoreSnapshot().book.spreads[1]?.frames[0]?.assetId,
    ).toBeUndefined()
    expect(toasts()).toEqual(['2 photos removed from the book'])
    expect(result.current.leaving).toEqual(['a', 'c'])
  })

  it('does nothing on a confirm with no question', () => {
    const { result } = draw()
    act(() => {
      result.current.dialog.onConfirm()
    })
    expect(gallery()).toEqual(['a', 'b', 'c', 'd'])
    expect(toasts()).toEqual([])
  })

  it('drops every pending closing-up when the tray goes: no callback runs after unmount', () => {
    const root = strip(['a', 'b', 'c', 'd'])
    const { result, unmount } = draw(root)
    act(() => {
      result.current.remove(['b'])
    })
    tileIn(root, 'c').focus()
    act(() => {
      vi.advanceTimersByTime(100)
      result.current.remove(['c'])
    })
    tileIn(root, 'b').remove()
    tileIn(root, 'c').remove()
    expect(document.activeElement).toBe(document.body)
    const pending = vi.getTimerCount()
    unmount()
    expect(vi.getTimerCount()).toBe(pending - 2)
    vi.advanceTimersByTime(LEAVE_MS)
    // a callback that ran would have put focus on d, the tile after c
    expect(document.activeElement).toBe(document.body)
  })

  it('forgets a closing-up once it ran: neither its end nor unmount clears it', () => {
    const set = vi.spyOn(window, 'setTimeout')
    const clear = vi.spyOn(window, 'clearTimeout')
    const { result, unmount } = draw()
    act(() => {
      result.current.remove(['c'])
    })
    const call = set.mock.calls.findIndex(([, ms]) => ms === LEAVE_MS)
    const id: unknown = set.mock.results[call]?.value
    expect(id).toBeDefined()
    act(() => {
      vi.advanceTimersByTime(LEAVE_MS)
    })
    unmount()
    expect(clear).not.toHaveBeenCalledWith(id)
    set.mockRestore()
    clear.mockRestore()
  })

  it('starts no closing-up when none of the photos is in the tray', () => {
    const set = vi.spyOn(window, 'setTimeout')
    const { result } = draw()
    act(() => {
      result.current.remove(['x'])
    })
    expect(toasts()).toEqual(['1 photo removed from the book'])
    expect(result.current.leaving).toEqual([])
    expect(set.mock.calls.some(([, ms]) => ms === LEAVE_MS)).toBe(false)
    set.mockRestore()
  })

  it('lets each removal go on its own time', () => {
    const { result } = draw()
    act(() => {
      result.current.remove(['c'])
    })
    act(() => {
      vi.advanceTimersByTime(100)
      result.current.remove(['d'])
    })
    expect(result.current.leaving).toEqual(['c', 'd'])
    act(() => {
      vi.advanceTimersByTime(LEAVE_MS - 100)
    })
    expect(result.current.leaving).toEqual(['d'])
    act(() => {
      vi.advanceTimersByTime(100)
    })
    expect(result.current.leaving).toEqual([])
  })
})
