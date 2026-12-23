import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import { suspendEditorKeys } from '../../../../editor/editorKeysGate'
import { useLayoutsBar } from '../../layouts/useLayoutsBar'
import { end, getCarry, start, subscribeCarry } from '../../state/carry'
import { cancelReplace, getReplace, replaceIn } from '../../state/replace'
import { clearToasts } from '../../state/toasts'
import { sayLayout, useLayoutNote } from './layoutNote'
import { createDesignCarry, placePhoto, usePlace } from './usePlace'

vi.mock('../../layouts/useLayoutsBar', () => ({
  useLayoutsBar: vi.fn(() => null),
}))
vi.mock('../../../../editor/thumbCache', async (load) => ({
  ...(await load<typeof import('../../../../editor/thumbCache')>()),
  getThumbUrl: (id: string) => (id === 'z' ? undefined : `thumb:${id}`),
}))

/** What `document.elementsFromPoint` gives: Design's drawn frame `data-frame`, by the point's x. */
const FRAMES_AT: Record<number, string> = { 100: 'f1', 200: 't1', 300: 'k1' }

let strip: HTMLElement

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      assets: {
        c: { widthPx: 3000, heightPx: 2000 },
        d: { widthPx: 1000, heightPx: 2000 },
      },
      gallery: ['c', 'd'],
      spreads: [
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({ id: 'f1' }),
            makeFrame({ id: 'f2' }),
            makeFrame({ id: 't1', kind: 'text' }),
            makeFrame({ id: 'k1', locked: true }),
          ],
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  strip = document.createElement('div')
  strip.className = 'pk-tray-strip'
  const tile = document.createElement('div')
  tile.dataset.photo = 'c'
  tile.getBoundingClientRect = () => new DOMRect(10, 700, 200, 120)
  strip.append(tile)
  document.body.append(strip)
  document.elementsFromPoint = (x: number) => {
    const id = FRAMES_AT[x]
    if (id === undefined) return [document.body]
    const el = document.createElement('div')
    el.className = 'pk-design-frame'
    el.setAttribute('data-frame', id)
    return [el, document.body]
  }
})

afterEach(() => {
  cleanup()
  cancelReplace()
  end()
  clearToasts()
  strip.remove()
  resetBookStore()
  vi.clearAllMocks()
})

const key = (k: string) => {
  const e = new KeyboardEvent('keydown', { key: k, cancelable: true })
  window.dispatchEvent(e)
  return e
}

const pointer = (type: string, x: number, y = 50) => {
  window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y }))
}

const assetOf = (frameId: string) =>
  getBookStoreSnapshot().book.spreads[0]?.frames.find((f) => f.id === frameId)
    ?.assetId

// Spec rd-prod-w3 §11 P28a: placing photos in Design.
describe('placePhoto', () => {
  it("makes the frame wait for the tray's next chosen photo", () => {
    placePhoto('s1', 'f2')
    expect(getReplace().on).toEqual({ spreadId: 's1', frameId: 'f2' })
  })
})

describe('createDesignCarry', () => {
  it('holds nothing until the tray carries photos', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    pointer('pointermove', 100)
    pointer('pointerup', 100)
    start({ kind: 'spread', spreadId: 's1' })
    expect(carry.get()).toBeNull()
    expect(key('Escape').defaultPrevented).toBe(false)
    off()
  })

  it('lifts the photos on the pointer as Arrange does, over the frame under it', () => {
    const carry = createDesignCarry()
    const seen = vi.fn()
    const unsubscribe = carry.subscribe(seen)
    const off = carry.attach('s1')
    pointer('pointermove', 100, 40)
    start({ kind: 'photos', assetIds: ['c', 'z'] })
    // the tile's 200 px width within 110–168, at the photo's 3 : 2
    expect(carry.get()).toEqual({
      assetIds: ['c', 'z'],
      photos: [{ src: 'thumb:c' }, { src: '' }],
      x: 100,
      y: 40,
      width: 168,
      height: 112,
      grow: 200 / 168,
      frameId: 'f1',
      back: null,
    })
    expect(getCarry().over).toEqual({
      kind: 'frame',
      spreadId: 's1',
      frameId: 'f1',
    })
    expect(seen).toHaveBeenCalled()
    // a second carry while one is held is not taken
    start({ kind: 'photos', assetIds: ['d'] })
    expect(carry.get()?.assetIds).toEqual(['c', 'z'])
    unsubscribe()
    seen.mockClear()
    off()
    expect(carry.get()).toBeNull()
    expect(seen).not.toHaveBeenCalled()
  })

  it('tells the carry store of a new frame only', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['c'] })
    const told = vi.fn()
    const unsubscribe = subscribeCarry(told)
    pointer('pointermove', 100)
    expect(told).toHaveBeenCalledTimes(1)
    pointer('pointermove', 100, 60)
    expect(told).toHaveBeenCalledTimes(1)
    expect(carry.get()?.y).toBe(60)
    unsubscribe()
    off()
  })

  it('reads the pointer before the table can stop it', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['c'] })
    const table = document.createElement('div')
    const stop = (e: Event) => {
      e.stopPropagation()
    }
    table.addEventListener('pointermove', stop)
    table.addEventListener('pointerup', stop)
    table.addEventListener('keydown', stop)
    document.body.append(table)
    table.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 100 }),
    )
    expect(carry.get()?.frameId).toBe('f1')
    table.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, clientX: 100 }),
    )
    expect(assetOf('f1')).toBe('c')
    end()
    start({ kind: 'photos', assetIds: ['c'] })
    table.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }),
    )
    expect(getCarry().what).toBeNull()
    table.remove()
    off()
  })

  it("finds the frame in the open spread's own frames, none in a spread gone", () => {
    resetBookStore({
      ...getBookStoreSnapshot(),
      book: {
        ...getBookStoreSnapshot().book,
        spreads: [
          makeSpread({
            id: 's0',
            frames: [makeFrame({ id: 'f1', locked: true })],
          }),
          ...getBookStoreSnapshot().book.spreads,
        ],
      },
    })
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['c'] })
    pointer('pointermove', 100)
    expect(carry.get()?.frameId).toBe('f1')
    off()
    end()

    const gone = createDesignCarry()
    const offGone = gone.attach('gone')
    start({ kind: 'photos', assetIds: ['c'] })
    pointer('pointermove', 100)
    expect(gone.get()?.frameId).toBeNull()
    offGone()
  })

  it('lifts a photo with no tile from nothing, at its own ratio', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['d'] })
    // no tile: the smallest width, 1 : 2; no pointer yet: the corner
    expect(carry.get()).toMatchObject({
      x: 0,
      y: 0,
      width: 110,
      height: 220,
      grow: 0.6,
    })
    expect(carry.get()?.frameId).toBeNull()
    off()
  })

  it('lights only a photo frame: not a text or a locked frame, not the table', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['c'] })
    for (const [x, frameId] of [
      [200, null],
      [100, 'f1'],
      [300, null],
      [5, null],
    ] as const) {
      pointer('pointermove', x)
      expect(carry.get()?.frameId).toBe(frameId)
      expect(carry.get()?.x).toBe(x)
      expect(getCarry().over).toEqual(
        frameId === null ? null : { kind: 'frame', spreadId: 's1', frameId },
      )
    }
    off()
  })

  it('drops the photo into the frame under the release: one place step', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['c'] })
    pointer('pointermove', 100)
    pointer('pointerup', 100)
    expect(assetOf('f1')).toBe('c')
    expect(carry.get()).toBeNull()
    off()
  })

  it('fills the spread from the frame with several photos', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['c', 'd'] })
    pointer('pointerup', 100)
    expect([assetOf('f1'), assetOf('f2')]).toEqual(['c', 'd'])
    off()
  })

  it('sends the hand back to its tile from a release on nothing, then lets it go', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['c'] })
    pointer('pointermove', 100)
    pointer('pointerup', 5)
    expect(assetOf('f1')).toBeUndefined()
    expect(carry.get()?.back).toEqual({
      x: 10,
      y: 700,
      width: 200,
      height: 120,
    })
    expect(carry.get()?.frameId).toBeNull()
    // going back it follows no pointer and drops nothing
    pointer('pointermove', 100)
    pointer('pointerup', 100)
    expect(carry.get()?.x).toBe(100)
    expect(assetOf('f1')).toBeUndefined()
    carry.settle()
    expect(carry.get()).toBeNull()
    off()
  })

  it('takes Esc while held: back to the tile, the carry ended; a tile gone ends it at once', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['c'] })
    pointer('pointermove', 100)
    expect(key('a').defaultPrevented).toBe(false)
    // Design's own Esc (bubble phase) does not hear it
    const design = vi.fn()
    window.addEventListener('keydown', design)
    expect(key('Escape').defaultPrevented).toBe(true)
    window.removeEventListener('keydown', design)
    expect(design).not.toHaveBeenCalled()
    expect(getCarry().what).toBeNull()
    expect(getCarry().over).toBeNull()
    expect(carry.get()?.back).not.toBeNull()
    // going back, Esc is not taken again
    expect(key('Escape').defaultPrevented).toBe(false)
    carry.settle()

    start({ kind: 'photos', assetIds: ['d'] })
    key('Escape')
    expect(carry.get()).toBeNull()
    off()
  })

  it('reads the window no longer once detached', () => {
    const carry = createDesignCarry()
    carry.attach('s1')()
    start({ kind: 'photos', assetIds: ['c'] })
    pointer('pointerup', 100)
    expect(carry.get()).toBeNull()
    expect(assetOf('f1')).toBeUndefined()
  })
})

const OPEN: { id: string | null } = { id: 's1' }

describe('usePlace', () => {
  it("steps the open spread's layouts by P15b's hook", () => {
    const { rerender } = renderHook(
      ({ id }: { id: string | null }) => {
        usePlace(id)
      },
      { initialProps: OPEN },
    )
    // M319: each step names its layout on Design's status line
    expect(useLayoutsBar).toHaveBeenLastCalledWith('s1', sayLayout)
    rerender({ id: null })
    expect(useLayoutsBar).toHaveBeenLastCalledWith(null, sayLayout)
  })

  it('lets the layout note go with the open spread', () => {
    const { result, rerender } = renderHook(
      ({ id }: { id: string | null }) => {
        usePlace(id)
        return useLayoutNote()
      },
      { initialProps: OPEN },
    )
    act(() => {
      sayLayout('s1')
    })
    expect(result.current).not.toBeNull()
    rerender({ id: 's2' })
    expect(result.current).toBeNull()
  })

  it("gives the open spread's hand, none with no spread", () => {
    const { result, rerender } = renderHook(
      ({ id }: { id: string | null }) => usePlace(id),
      { initialProps: OPEN },
    )
    act(() => {
      start({ kind: 'photos', assetIds: ['c'] })
    })
    expect(result.current.hand?.assetIds).toEqual(['c'])
    act(() => {
      result.current.settle()
    })
    expect(result.current.hand).toBeNull()
    rerender({ id: null })
    act(() => {
      end()
      start({ kind: 'photos', assetIds: ['c'] })
    })
    expect(result.current.hand).toBeNull()
  })

  it('ends the choosing with Esc, and only then', () => {
    renderHook(() => {
      usePlace('s1')
    })
    expect(key('Escape').defaultPrevented).toBe(false)

    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'f2' })
    })
    expect(key('a').defaultPrevented).toBe(false)
    expect(getReplace().on).not.toBeNull()
    expect(key('Escape').defaultPrevented).toBe(true)
    expect(getReplace().on).toBeNull()
  })

  it('leaves the choosing’s Esc to a screen over the editor', () => {
    renderHook(() => {
      usePlace('s1')
    })
    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'f2' })
    })
    const resume = suspendEditorKeys()
    expect(key('Escape').defaultPrevented).toBe(false)
    resume()
    expect(getReplace().on).not.toBeNull()
    act(() => {
      cancelReplace()
    })
  })

  // Designer parity rd-prod-w3 M308: Select's Esc (the keymap's, the window's bubble phase) never lets the frame go
  it("takes the choosing's Esc before the window's own keys hear it", () => {
    const heard = vi.fn()
    window.addEventListener('keydown', heard)
    renderHook(() => {
      usePlace('s1')
    })
    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'f2' })
    })
    const field = document.createElement('button')
    document.body.append(field)
    act(() => {
      field.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      )
    })
    expect(getReplace().on).toBeNull()
    expect(heard).not.toHaveBeenCalled()
    // the choosing over, Esc goes on to the window's keys
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    expect(heard).toHaveBeenCalledTimes(1)
    window.removeEventListener('keydown', heard)
    field.remove()
  })

  it('lets Esc go once it is unmounted', () => {
    const { unmount } = renderHook(() => {
      usePlace('s1')
    })
    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'f2' })
    })
    unmount()
    expect(key('Escape').defaultPrevented).toBe(false)
    expect(getReplace().on).not.toBeNull()
  })
})
