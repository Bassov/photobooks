import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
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
  getEditorStatus,
  setEditorStatus,
} from '../../../../editor/editorStatus'
import {
  LOCK_NOTE_MS,
  dragOf,
  lockedWords,
  movable,
  nudge,
  offsetOf,
  round,
  sayLocked,
  startMove,
} from './useMove'

/** Spread s1 (560 × 210 mm) drawn 1120 px wide: 2 px a millimetre. */
const PAPER = new DOMRect(0, 0, 1120, 420)

function reset(
  frames = [makeFrame({ id: 'a' })],
  guides: { id: string; orientation: 'vertical'; offsetMm: number }[] = [],
) {
  resetBookStore({
    book: makeBook({
      guides,
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames }),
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
  setSnapOn(true)
  setGridVisible(true)
  setGuidesVisible(true)
  resetBookStore()
})

const grab = (ids: readonly string[] = ['a']) =>
  startMove({ spreadId: 's1', ids, x: 100, y: 100, paper: PAPER })

describe('startMove', () => {
  it('under 3 px is no drag: nothing moves, no step', () => {
    const move = grab()
    move.move(102, 101)
    expect(move.end()).toBe(false)
    expect(rectOf('a')).toMatchObject({ x: 10, y: 10 })
    expect(undo()).toBeNull()
  })

  it('past 3 px every pointer move writes the book; the whole drag is one step, the kit\'s "Move frame"', () => {
    const move = grab()
    move.move(103, 100)
    expect(rectOf('a')).toMatchObject({ x: 11.5, y: 10 })
    expect(getHeld().kind).toBe('move')
    move.move(120, 90)
    move.move(140, 80)
    expect(move.end()).toBe(true)
    expect(getHeld().kind).toBe('none')
    expect(rectOf('a')).toMatchObject({ x: 30, y: 0 })
    expect(undo()).toBe('Move frame')
    undoBook()
    expect(rectOf('a')).toMatchObject({ x: 10, y: 10 })
    expect(undo()).toBeNull()
  })

  it('Undo while held puts the frame back; the next pointer move carries it from there to under the pointer', () => {
    const move = grab()
    move.move(140, 100)
    expect(rectOf('a')).toMatchObject({ x: 30, y: 10 })
    undoBook()
    expect(rectOf('a')).toMatchObject({ x: 10, y: 10 })
    move.move(144, 100)
    expect(move.end()).toBe(true)
    // 44 px at 2 px a millimetre from x 10, not 10 + 2 (the 4 px since the last event)
    expect(rectOf('a')).toMatchObject({ x: 32, y: 10 })
    expect(undo()).toBe('Move frame')
    undoBook()
    expect(rectOf('a')).toMatchObject({ x: 10, y: 10 })
  })

  it('Undo while held and no pointer move after: the frame stays where the undo put it', () => {
    const move = grab()
    move.move(140, 100)
    undoBook()
    move.end()
    expect(rectOf('a')).toMatchObject({ x: 10, y: 10 })
  })

  it('the carried frame gone from the book while held: the next pointer move writes nothing', () => {
    const move = grab()
    move.move(140, 100)
    reset([makeFrame({ id: 'b' })])
    const gone = getBookStoreSnapshot().book
    move.move(150, 100)
    expect(move.end()).toBe(true)
    expect(getBookStoreSnapshot().book).toBe(gone)
  })

  it('a press on a spread the book does not have: a drag, nothing written', () => {
    const was = getBookStoreSnapshot().book
    const move = startMove({
      spreadId: 's9',
      ids: ['a'],
      x: 100,
      y: 100,
      paper: PAPER,
    })
    move.move(140, 100)
    expect(move.end()).toBe(true)
    expect(getBookStoreSnapshot().book).toBe(was)
  })

  it('reaches over the page edge into the bleed and stays there', () => {
    const move = grab()
    move.move(70, 70)
    move.end()
    expect(rectOf('a')).toMatchObject({ x: -5, y: -5 })
  })

  it('Esc while held: the frames return and no step is left', () => {
    const move = grab()
    move.move(160, 140)
    move.cancel()
    expect(rectOf('a')).toMatchObject({ x: 10, y: 10 })
    expect(undo()).toBeNull()
    expect(getHeld().kind).toBe('none')
  })

  it('Esc with no drag yet leaves the book alone', () => {
    const move = grab()
    move.cancel()
    expect(rectOf('a')).toMatchObject({ x: 10, y: 10 })
  })

  it('several move by one delta, the locked one stays; the step names the frames moved', () => {
    reset([
      makeFrame({ id: 'a' }),
      makeFrame({ id: 'b', rect: { x: 200, y: 10, width: 50, height: 50 } }),
      makeFrame({
        id: 'c',
        locked: true,
        rect: { x: 300, y: 10, width: 50, height: 50 },
      }),
    ])
    const move = grab(['a', 'b', 'c'])
    move.move(120, 100)
    move.end()
    expect(rectOf('a')?.x).toBe(20)
    expect(rectOf('b')?.x).toBe(210)
    expect(rectOf('c')?.x).toBe(300)
    expect(undo()).toBe('Move frames')
  })

  it('only locked frames: a drag moves nothing and writes no step', () => {
    reset([makeFrame({ id: 'a', locked: true })])
    const move = grab()
    move.move(150, 100)
    // nothing is held: no lines drawn for frames that do not move
    expect(getHeld().kind).toBe('none')
    expect(move.end()).toBe(true)
    expect(rectOf('a')?.x).toBe(10)
    expect(undo()).toBeNull()
  })

  it('Esc with no drag drops no step of an earlier edit', () => {
    nudge('s1', ['a'], 1, 0)
    const move = grab()
    move.move(101, 100)
    move.cancel()
    expect(rectOf('a')).toMatchObject({ x: 11, y: 10 })
    expect(undo()).toBe('Nudge frame')
  })

  it("a set snaps by its common box across: its right edge on a neighbour's left; no frame's line left open", () => {
    reset([
      makeFrame({ id: 'a', rect: { x: 10, y: 10, width: 50, height: 50 } }),
      makeFrame({ id: 'b', rect: { x: 200, y: 10, width: 50, height: 50 } }),
      makeFrame({ id: 'c', rect: { x: 300, y: 120, width: 50, height: 50 } }),
    ])
    setSnapOn(true)
    const move = grab(['a', 'b'])
    // the set's box 10..250 carried 47 mm: its right edge 3 mm short of c (300)
    move.move(100 + 2 * 47, 100)
    expect(rectOf('a')).toMatchObject({ x: 60, y: 10 })
    expect(rectOf('b')).toMatchObject({ x: 250, y: 10 })
    const line = getHeld().snap?.lines.find((l) => l.axis === 'v')
    expect(line).toMatchObject({ label: 'frame edge', edge: 'r' })
    expect(line?.frame).toBeUndefined()
    expect(getHeld().carried).toEqual([])
    move.end()
    expect(undo()).toBe('Move frames')
  })

  it("a set snaps by its common box down: its lower edge on a neighbour's top", () => {
    reset([
      makeFrame({ id: 'a', rect: { x: 10, y: 10, width: 50, height: 50 } }),
      makeFrame({ id: 'b', rect: { x: 100, y: 100, width: 50, height: 50 } }),
      makeFrame({ id: 'c', rect: { x: 400, y: 200, width: 50, height: 5 } }),
    ])
    setSnapOn(true)
    const move = grab(['a', 'b'])
    // the set's box 10..150 down 47 mm: its lower edge 3 mm short of c's top (200)
    move.move(100, 100 + 2 * 47)
    expect(rectOf('a')).toMatchObject({ x: 10, y: 60 })
    expect(rectOf('b')).toMatchObject({ x: 100, y: 150 })
    const line = getHeld().snap?.lines.find((l) => l.axis === 'h')
    expect(line).toMatchObject({ label: 'frame edge', edge: 'b' })
    move.end()
  })

  it('a shown guide catches the frame; a hidden one does not', () => {
    const at = [
      makeFrame({ id: 'a', rect: { x: 10, y: 120, width: 50, height: 50 } }),
    ]
    const guides = [
      { id: 'g', orientation: 'vertical' as const, offsetMm: 150 },
    ]
    reset(at, guides)
    setSnapOn(true)
    setGuidesVisible(true)
    // a's left edge carried to 147 mm: 3 mm short of the guide
    const shown = grab()
    shown.move(100 + 2 * 137, 100)
    expect(rectOf('a')?.x).toBe(150)
    expect(getHeld().snap?.lines[0]).toMatchObject({ label: 'guide' })
    shown.end()

    reset(at, guides)
    setGuidesVisible(false)
    const hidden = grab()
    hidden.move(100 + 2 * 137, 100)
    expect(rectOf('a')?.x).toBe(147)
    hidden.end()
  })

  it("with Snap on the frame lands on a neighbour's edge and the kit's line is held", () => {
    reset([
      makeFrame({ id: 'a', rect: { x: 10, y: 120, width: 50, height: 50 } }),
      makeFrame({ id: 'b', rect: { x: 100, y: 10, width: 50, height: 50 } }),
    ])
    setSnapOn(true)
    const move = grab()
    // a's left edge 3 mm past b's right edge (150): within 8 px at 2 px a millimetre
    move.move(100 + 2 * 143, 100)
    expect(rectOf('a')?.x).toBe(150)
    expect(getHeld().snap?.lines[0]).toMatchObject({
      label: 'frame edge',
      edge: 'l',
      frame: 'a',
    })
    move.end()
    expect(getHeld().snap).toBeNull()
  })

  it('the grid catches only while it shows; guides only while they show', () => {
    reset([
      makeFrame({ id: 'a', rect: { x: 10, y: 120, width: 50, height: 50 } }),
    ])
    setSnapOn(true)
    setGuidesVisible(true)
    setGridVisible(true)
    const move = grab()
    move.move(100 + 2 * 100, 100)
    move.end()
    expect(rectOf('a')?.x).not.toBeUndefined()
  })
})

describe('nudge', () => {
  it('moves the unlocked picked frames, one step each', () => {
    reset([makeFrame({ id: 'a' }), makeFrame({ id: 'b', locked: true })])
    expect(nudge('s1', ['a', 'b'], 1, 0)).toBe(true)
    expect(nudge('s1', ['a', 'b'], 0, -10)).toBe(true)
    expect(rectOf('a')).toMatchObject({ x: 11, y: 0 })
    expect(rectOf('b')).toMatchObject({ x: 10, y: 10 })
    expect(undo()).toBe('Nudge frame')
    undoBook()
    expect(rectOf('a')).toMatchObject({ x: 11, y: 10 })
  })

  it('names several and does nothing with none to move', () => {
    reset([makeFrame({ id: 'a' }), makeFrame({ id: 'b' })])
    nudge('s1', ['a', 'b'], 1, 0)
    expect(undo()).toBe('Nudge frames')
    expect(nudge('s1', [], 1, 0)).toBe(false)
    expect(nudge('nope', ['a'], 1, 0)).toBe(false)
  })
})

describe('the lock (P23c)', () => {
  afterEach(() => {
    setEditorStatus('')
  })

  it('lockedWords: the kit’s three sentences', () => {
    expect(lockedWords(1, false)).toBe(
      'This frame is locked. Ctrl L unlocks it',
    )
    expect(lockedWords(2, false)).toBe(
      'These frames are locked. Ctrl L unlocks them',
    )
    expect(lockedWords(1, true)).toBe('The locked frame stays where it is')
    expect(lockedWords(3, true)).toBe('The locked frame stays where it is')
  })

  it('a locked frame dragged: it stays, no step; past 3 px the sentence, said once', () => {
    reset([makeFrame({ id: 'a', locked: true })])
    const move = grab()
    move.move(102, 100)
    expect(getEditorStatus()).toBe('')
    move.move(110, 100)
    expect(getEditorStatus()).toBe('This frame is locked. Ctrl L unlocks it')
    setEditorStatus('')
    move.move(140, 100)
    expect(getEditorStatus()).toBe('')
    expect(move.end()).toBe(true)
    expect(rectOf('a')).toMatchObject({ x: 10, y: 10 })
    expect(undo()).toBeNull()
  })

  it('with a free frame beside it: the free one moves, the line says the locked one stays', () => {
    reset([makeFrame({ id: 'a' }), makeFrame({ id: 'b', locked: true })])
    const move = grab(['a', 'b'])
    move.move(120, 100)
    move.end()
    expect(getEditorStatus()).toBe('The locked frame stays where it is')
    expect(rectOf('a')).toMatchObject({ x: 20, y: 10 })
    expect(rectOf('b')).toMatchObject({ x: 10, y: 10 })
  })

  it('the sentence leaves after 2.5 s', () => {
    vi.useFakeTimers()
    try {
      reset([makeFrame({ id: 'a', locked: true })])
      expect(sayLocked('s1', ['a'])).toBe(true)
      vi.advanceTimersByTime(LOCK_NOTE_MS - 1)
      expect(getEditorStatus()).not.toBe('')
      vi.advanceTimersByTime(1)
      expect(getEditorStatus()).toBe('')
    } finally {
      vi.useRealTimers()
    }
  })

  it('sayLocked: nothing locked, nothing said', () => {
    reset([makeFrame({ id: 'a' }), makeFrame({ id: 'b', locked: true })])
    expect(sayLocked('s1', ['a'])).toBe(false)
    expect(sayLocked('s9', ['b'])).toBe(false)
    expect(getEditorStatus()).toBe('')
    expect(sayLocked('s1', ['b', 'c'])).toBe(true)
    expect(getEditorStatus()).toBe(
      'These frames are locked. Ctrl L unlocks them',
    )
  })

  it('an arrow on a locked frame alone: the sentence, no step', () => {
    reset([makeFrame({ id: 'a', locked: true })])
    expect(nudge('s1', ['a'], 1, 0)).toBe(true)
    expect(getEditorStatus()).toBe('This frame is locked. Ctrl L unlocks it')
    expect(undo()).toBeNull()
  })
})

describe('dragOf, offsetOf', () => {
  it('a copy’s drag keeps every frame among the lines; a move’s leaves its own out', () => {
    reset([
      makeFrame({ id: 'a' }),
      makeFrame({ id: 'b', rect: { x: 200, y: 10, width: 50, height: 50 } }),
    ])
    setSnapOn(true)
    const start = { spreadId: 's1', ids: ['a'], x: 0, y: 0, paper: PAPER }
    const copy = dragOf(start, ['a'], true)
    const moved = dragOf(start, ['a'], false)
    expect(copy?.frameIds).toEqual(['a'])
    expect(copy?.from).toMatchObject({
      x: 10,
      y: 10,
      width: 100,
      height: 100,
    })
    expect(copy?.pxPerMm).toBe(2)
    // 1 mm off its own left edge: the copy catches the original's edge, the move has no such line
    expect(offsetOf(need(copy), 2, 0).x).toBe(0)
    expect(offsetOf(need(moved), 2, 0).x).toBe(1)
    expect(dragOf(start, ['x'], true)).toBeNull()
    expect(dragOf({ ...start, spreadId: 's9' }, ['a'], true)).toBeNull()
  })

  it('offsetOf rounds to a hundredth of a millimetre', () => {
    const drag = need(
      dragOf(
        { spreadId: 's1', ids: ['a'], x: 0, y: 0, paper: PAPER },
        ['a'],
        false,
      ),
    )
    expect(offsetOf(drag, 3.333, -7.777)).toMatchObject({ x: 1.67, y: -3.89 })
    expect(round(1.005)).toBe(1)
    expect(round(2.236)).toBe(2.24)
  })
})

function need<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('missing')
  return v
}

describe('movable', () => {
  it("is the spread's own unlocked frames the ids name", () => {
    reset([makeFrame({ id: 'a' }), makeFrame({ id: 'b', locked: true })])
    const { book } = getBookStoreSnapshot()
    expect(movable(book, 's1', ['a', 'b', 'x'])).toEqual(['a'])
    expect(movable(book, 's9', ['a'])).toEqual([])
  })
})
