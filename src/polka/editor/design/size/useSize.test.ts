import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import type { Frame } from '../../../../core'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { setGridVisible, setSnapOn } from '../../../../editor/gridView'
import { setGuidesVisible } from '../../../../editor/guidesView'
import { getHeld } from '../state/held'
import {
  atLeast,
  getSizingSet,
  SIZE_WORD,
  smallestOf,
  startSize,
  useSizingSet,
  type SizeKeys,
  type SizeSession,
} from './useSize'

/** Spread s1 (560 × 210 mm) drawn 1120 px wide: 2 px a millimetre. */
const PAPER = new DOMRect(0, 0, 1120, 420)
const NO_KEYS: SizeKeys = { shiftKey: false, altKey: false }
const SHIFT: SizeKeys = { shiftKey: true, altKey: false }
const ALT: SizeKeys = { shiftKey: false, altKey: true }

/** A frame of 50 × 50 mm at (10, 10). */
const frame = (over: Partial<Frame>) =>
  makeFrame({ rect: { x: 10, y: 10, width: 50, height: 50 }, ...over })

/** The sessions a test opened: ended after it, so no held set leaks. */
const sessions: SizeSession[] = []

function reset(frames: Frame[] = [frame({ id: 'a' })]) {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames }),
        // s1 a spread of two pages, not the last single page
        makeSpread({ id: 's2', frames: [] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const rectOf = (id: string) =>
  getBookStoreSnapshot().book.spreads[1]?.frames.find((f) => f.id === id)?.rect
const undo = () => getHistorySnapshot().undoLabel

beforeEach(() => {
  reset()
  setSnapOn(false)
  setGridVisible(false)
  setGuidesVisible(false)
})

afterEach(() => {
  for (const s of sessions.splice(0)) s.end()
  setSnapOn(true)
  setGridVisible(true)
  setGuidesVisible(true)
  resetBookStore()
})

/** Frame a (10, 10, 50 × 50 mm) pressed at its lower right corner (120, 120 px). */
const grab = (
  handle: 'se' | 'e' | 'nw' | 'n' = 'se',
  id = 'a',
  paper = PAPER,
) => {
  const session = startSize({
    spreadId: 's1',
    id,
    handle,
    x: 120,
    y: 120,
    paper,
  })
  sessions.push(session)
  return session
}

describe('smallestOf', () => {
  it('is 5 × 5 mm; a text frame 10 wide, held at the 5 mm the core sizes to', () => {
    expect(smallestOf({})).toEqual({ width: 5, height: 5 })
    expect(smallestOf({ kind: 'image' })).toEqual({ width: 5, height: 5 })
    expect(smallestOf({ kind: 'text' })).toEqual({ width: 10, height: 5 })
  })
})

describe('atLeast', () => {
  const from = { x: 10, y: 10, width: 50, height: 50 }
  it('leaves a box big enough as it is', () => {
    const box = { x: 10, y: 10, width: 20, height: 8 }
    expect(atLeast(box, from, 0, 'se', { width: 10, height: 5 }, false)).toBe(
      box,
    )
    const exact = { x: 3, y: 4, width: 10, height: 5 }
    expect(atLeast(exact, from, 0, 'se', { width: 10, height: 5 }, false)).toBe(
      exact,
    )
  })

  it('grows a box too low only in its height', () => {
    expect(
      atLeast(
        { x: 10, y: 10, width: 20, height: 3 },
        from,
        0,
        'se',
        { width: 10, height: 5 },
        false,
      ),
    ).toEqual({ x: 10, y: 10, width: 20, height: 5 })
  })

  it("turned 90°, a lower handle's fixed edge stands on the frame's right", () => {
    const got = atLeast(
      { x: 10, y: 10, width: 50, height: 2 },
      from,
      90,
      's',
      { width: 5, height: 5 },
      false,
    )
    expect(got.height).toBe(5)
    expect(got.x + got.width / 2).toBeCloseTo(57.5)
    expect(got.y + got.height / 2).toBeCloseTo(35)
  })

  it('grows a box under the smallest size from its fixed edges', () => {
    const se = atLeast(
      { x: 10, y: 10, width: 4, height: 8 },
      from,
      0,
      'se',
      { width: 10, height: 5 },
      false,
    )
    expect(se).toEqual({ x: 10, y: 10, width: 10, height: 8 })
    const nw = atLeast(
      { x: 56, y: 57, width: 4, height: 3 },
      from,
      0,
      'nw',
      { width: 10, height: 5 },
      false,
    )
    expect(nw.x).toBeCloseTo(50)
    expect(nw.y).toBeCloseTo(55)
    expect(nw.width).toBe(10)
    expect(nw.height).toBe(5)
  })

  it('from the middle with Alt; along its own axes when turned', () => {
    const mid = atLeast(
      { x: 33, y: 33, width: 4, height: 4 },
      from,
      0,
      'se',
      { width: 10, height: 10 },
      true,
    )
    expect(mid).toEqual({ x: 30, y: 30, width: 10, height: 10 })
    // turned 90°: the frame's own right edge points down the spread
    const turned = atLeast(
      { x: 10, y: 10, width: 4, height: 50 },
      from,
      90,
      'e',
      { width: 10, height: 5 },
      false,
    )
    expect(turned.width).toBe(10)
    expect(turned.x + turned.width / 2).toBeCloseTo(35)
    expect(turned.y + turned.height / 2).toBeCloseTo(15)
  })
})

describe('startSize', () => {
  it('under 3 px is no drag: nothing is sized, no step', () => {
    const size = grab()
    size.move(122, 121, NO_KEYS)
    expect(size.end()).toBe(false)
    expect(rectOf('a')).toMatchObject({ width: 50, height: 50 })
    expect(undo()).toBeNull()
  })

  it('3 px is a drag; a move that sizes nothing writes no step', () => {
    const size = grab('n')
    // the upper handle pulled sideways: the box stays
    size.move(123, 120, NO_KEYS)
    expect(getSizingSet()).toBe('line')
    expect(getHeld()).toEqual({ kind: 'size', snap: null, carried: [] })
    expect(size.end()).toBe(true)
    expect(undo()).toBeNull()
  })

  it("Esc takes back only this drag's own step: an earlier edit stays", () => {
    const first = grab()
    first.move(130, 130, NO_KEYS)
    first.end()
    const idle = grab('e')
    idle.cancel()
    expect(rectOf('a')).toMatchObject({ width: 55, height: 55 })
    expect(undo()).toBe(SIZE_WORD)
  })

  it('sizes the frame the press names, not the first of the spread', () => {
    reset([
      frame({ id: 'a' }),
      frame({ id: 'b', rect: { x: 100, y: 10, width: 50, height: 50 } }),
    ])
    const size = startSize({
      spreadId: 's1',
      id: 'b',
      handle: 'e',
      x: 300,
      y: 70,
      paper: PAPER,
    })
    sessions.push(size)
    size.move(320, 70, NO_KEYS)
    expect(rectOf('b')).toMatchObject({ x: 100, width: 60 })
    expect(rectOf('a')).toMatchObject({ x: 10, width: 50 })
  })

  it('with Snap on the frame is not caught by its own edges where they stood', () => {
    setSnapOn(true)
    const size = grab('e')
    // the right edge 2 mm on from 60: its old place is within reach
    size.move(124, 120, NO_KEYS)
    expect(rectOf('a')?.width).toBe(52)
    expect(getHeld().snap).toBeNull()
    size.end()
  })

  it('a spread not drawn sizes nothing; under 3 px it is no drag', () => {
    const size = startSize({
      spreadId: 'nope',
      id: 'a',
      handle: 'se',
      x: 120,
      y: 120,
      paper: PAPER,
    })
    size.move(121, 121, NO_KEYS)
    expect(size.end()).toBe(false)
    size.cancel()
    expect(getHeld().kind).toBe('none')
  })

  it('past 3 px each move writes the book; one step `Size frame`; the set it began with is held', () => {
    const size = grab()
    size.move(130, 124, NO_KEYS)
    expect(rectOf('a')).toEqual({ x: 10, y: 10, width: 55, height: 52 })
    expect(getHeld().kind).toBe('size')
    expect(getSizingSet()).toBe('line')
    size.move(160, 140, NO_KEYS)
    expect(size.end()).toBe(true)
    expect(rectOf('a')).toEqual({ x: 10, y: 10, width: 70, height: 60 })
    expect(getHeld().kind).toBe('none')
    expect(getSizingSet()).toBeNull()
    expect(undo()).toBe(SIZE_WORD)
    undoBook()
    expect(rectOf('a')).toEqual({ x: 10, y: 10, width: 50, height: 50 })
    expect(undo()).toBeNull()
  })

  it('Shift keeps the proportions; Alt sizes from the middle', () => {
    const kept = grab()
    kept.move(160, 130, SHIFT)
    kept.end()
    expect(rectOf('a')).toEqual({ x: 10, y: 10, width: 70, height: 70 })
    undoBook()
    const mid = grab('e')
    mid.move(140, 120, ALT)
    mid.end()
    expect(rectOf('a')).toEqual({ x: 0, y: 10, width: 70, height: 50 })
  })

  it('a frame stops at 5 mm; a text frame at 10 wide', () => {
    const size = grab()
    size.move(0, 0, NO_KEYS)
    size.end()
    expect(rectOf('a')).toEqual({ x: 10, y: 10, width: 5, height: 5 })
    reset([frame({ id: 't', kind: 'text' })])
    const text = grab('se', 't')
    text.move(0, 0, NO_KEYS)
    text.end()
    expect(rectOf('t')).toEqual({ x: 10, y: 10, width: 10, height: 5 })
  })

  it('reaches over the page edge into the bleed', () => {
    const size = startSize({
      spreadId: 's1',
      id: 'a',
      handle: 'nw',
      x: 20,
      y: 20,
      paper: PAPER,
    })
    size.move(10, 14, NO_KEYS)
    size.end()
    expect(rectOf('a')).toEqual({ x: 5, y: 7, width: 55, height: 53 })
    const out = startSize({
      spreadId: 's1',
      id: 'a',
      handle: 'nw',
      x: 10,
      y: 14,
      paper: PAPER,
    })
    out.move(-6, 4, NO_KEYS)
    out.end()
    expect(rectOf('a')).toMatchObject({ x: -3, y: 2 })
  })

  it('Esc while held: the frame returns and no step is left', () => {
    const size = grab()
    size.move(180, 170, NO_KEYS)
    size.cancel()
    expect(rectOf('a')).toEqual({ x: 10, y: 10, width: 50, height: 50 })
    expect(undo()).toBeNull()
    expect(getHeld().kind).toBe('none')
    expect(getSizingSet()).toBeNull()
    // Esc before any drag leaves the book alone
    const idle = grab()
    idle.cancel()
    expect(undo()).toBeNull()
  })

  it('a locked or missing frame is not sized; the press still counts as a drag', () => {
    reset([frame({ id: 'a', locked: true })])
    const size = grab()
    size.move(160, 160, NO_KEYS)
    expect(size.end()).toBe(true)
    expect(rectOf('a')).toEqual({ x: 10, y: 10, width: 50, height: 50 })
    expect(getHeld().kind).toBe('none')
    const missing = grab('se', 'zz')
    missing.move(160, 160, NO_KEYS)
    missing.cancel()
    expect(undo()).toBeNull()
  })

  it('a small frame on the screen holds its small set while sized', () => {
    const size = grab('se', 'a', new DOMRect(0, 0, 280, 105))
    size.move(130, 130, NO_KEYS)
    // 50 mm at half a px a millimetre: 25 px, both sides short
    expect(getSizingSet()).toBe('corners')
    size.end()
  })

  it('with Snap on an upright frame catches a neighbour with its moving edge; the kit draws the line', () => {
    reset([
      frame({ id: 'a' }),
      frame({ id: 'b', rect: { x: 72, y: 100, width: 30, height: 30 } }),
    ])
    setSnapOn(true)
    const size = grab('e')
    // the right edge to 70.5 mm: 3 px short of b's left edge
    size.move(141, 120, NO_KEYS)
    expect(rectOf('a')?.width).toBe(62)
    expect(getHeld().snap?.lines[0]).toMatchObject({
      label: 'frame edge',
      edge: 'r',
      frame: 'a',
    })
    size.end()
  })

  it('in proportion or turned, the pointer is followed and nothing is caught', () => {
    reset([
      frame({ id: 'a' }),
      frame({ id: 'b', rect: { x: 72, y: 100, width: 30, height: 30 } }),
    ])
    setSnapOn(true)
    const kept = grab('e')
    kept.move(141, 120, SHIFT)
    expect(rectOf('a')?.width).toBe(60.5)
    expect(getHeld().snap).toBeNull()
    kept.cancel()
    reset([
      frame({ id: 'a', rotationDeg: 10 }),
      frame({ id: 'b', rect: { x: 72, y: 100, width: 30, height: 30 } }),
    ])
    const turned = grab('e')
    turned.move(141, 120, NO_KEYS)
    expect(getHeld().snap).toBeNull()
    turned.end()
  })
})

describe('useSizingSet', () => {
  it('follows the held set', () => {
    const { result } = renderHook(() => useSizingSet())
    expect(result.current).toBeNull()
    const size = grab()
    act(() => {
      size.move(130, 130, NO_KEYS)
    })
    expect(result.current).toBe('line')
    act(() => {
      size.end()
    })
    expect(result.current).toBeNull()
  })
})
