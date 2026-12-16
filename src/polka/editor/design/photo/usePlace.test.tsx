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
import { useLayoutsBar } from '../../layouts/useLayoutsBar'
import { end, getCarry, start } from '../../state/carry'
import { cancelReplace, getReplace, replaceIn } from '../../state/replace'
import { clearToasts } from '../../state/toasts'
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
    off()
    expect(carry.get()).toBeNull()
  })

  it('lifts a photo with no tile from nothing, at its own ratio', () => {
    const carry = createDesignCarry()
    const off = carry.attach('s1')
    start({ kind: 'photos', assetIds: ['d'] })
    // no tile: the smallest width, 1 : 2
    expect(carry.get()).toMatchObject({ width: 110, height: 220, grow: 0.6 })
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
    expect(getCarry().over).toBeNull()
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
    expect(getCarry().over).toBeNull()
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
    expect(key('Escape').defaultPrevented).toBe(true)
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
    expect(useLayoutsBar).toHaveBeenLastCalledWith('s1')
    rerender({ id: null })
    expect(useLayoutsBar).toHaveBeenLastCalledWith(null)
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

  it('lets Esc go once it is unmounted', () => {
    const { unmount } = renderHook(() => {
      usePlace('s1')
    })
    replaceIn({ spreadId: 's1', frameId: 'f2' })
    unmount()
    expect(key('Escape').defaultPrevented).toBe(false)
    expect(getReplace().on).not.toBeNull()
  })
})
