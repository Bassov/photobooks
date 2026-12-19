import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import {
  getEditorStatus,
  getEditorStatusLine,
} from '../../../../editor/editorStatus'
import {
  getEditorTool,
  resetEditorToolForTests,
  setEditorTool,
} from '../../../../editor/editorToolStore'
import {
  getFrameSelection,
  resetFrameSelection,
} from '../../../../editor/frameSelection'
import { getView, open, resetView } from '../../state/view'
import { getHeld } from '../state/held'
import {
  MIN_DRAW_MM,
  NEW_FRAME_ID,
  drawnBox,
  newFrameWords,
  startDraw,
  useDrawn,
} from './useDraw'

/** Spread s1 (560 × 210 mm) drawn 1120 px wide from (100, 50): 2 px a millimetre. */
const PAPER = new DOMRect(100, 50, 1120, 420)
const NO_KEYS = { shiftKey: false, altKey: false }

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames: [] }),
        makeSpread({ id: 's2', frames: [] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  open('s1')
  setEditorTool('frame')
})

afterEach(() => {
  resetEditorToolForTests()
  resetFrameSelection()
  resetView()
  resetBookStore()
})

const framesOf = () => getBookStoreSnapshot().book.spreads[1]?.frames ?? []
const press = (x = 120, y = 70) =>
  startDraw({ spreadId: 's1', x, y, paper: PAPER })

describe('drawnBox', () => {
  it('from the press to the pointer either way, Shift a square, Alt from the press outwards', () => {
    const a = { x: 50, y: 40 }
    expect(drawnBox(a, { x: 80, y: 50 }, NO_KEYS)).toEqual({
      x: 50,
      y: 40,
      width: 30,
      height: 10,
    })
    expect(drawnBox(a, { x: 20, y: 30 }, NO_KEYS)).toEqual({
      x: 20,
      y: 30,
      width: 30,
      height: 10,
    })
    expect(
      drawnBox(a, { x: 20, y: 30 }, { shiftKey: true, altKey: false }),
    ).toEqual({ x: 20, y: 10, width: 30, height: 30 })
    expect(
      drawnBox(a, { x: 60, y: 45 }, { shiftKey: false, altKey: true }),
    ).toEqual({ x: 40, y: 35, width: 20, height: 10 })
    expect(drawnBox(a, { x: 60.333, y: 45 }, NO_KEYS).width).toBe(10.33)
  })
})

describe('newFrameWords', () => {
  it('the kit’s line: whole millimetres plain, one decimal otherwise', () => {
    expect(newFrameWords({ width: 77, height: 68.6 })).toBe(
      'New frame 77 × 68.6 mm',
    )
  })
})

describe('startDraw', () => {
  it('past 3 px the frame being drawn shows with its size; let go: one step, picked, the tool back to Select', () => {
    const { result } = renderHook(() => useDrawn())
    const draw = press()
    act(() => {
      draw.move(121, 71)
    })
    expect(result.current).toBeNull()
    act(() => {
      draw.move(180, 110)
    })
    expect(result.current?.id).toBe(NEW_FRAME_ID)
    const box = result.current?.box
    expect(box?.x).toBeCloseTo(10 / 560, 9)
    expect(box?.y).toBeCloseTo(10 / 210, 9)
    expect(box?.w).toBeCloseTo(30 / 560, 9)
    expect(box?.h).toBeCloseTo(20 / 210, 9)
    expect(getHeld().kind).toBe('draw')
    expect(getEditorStatus()).toBe('New frame 30 × 20 mm')
    expect(framesOf()).toHaveLength(0)
    act(() => {
      expect(draw.end()).toBe(true)
    })
    expect(result.current).toBeNull()
    expect(getHeld().kind).toBe('none')
    expect(getEditorStatus()).toBe('')
    // the size's sentence leaves with the kit's fade (M345)
    expect(getEditorStatusLine()).toMatchObject({
      text: 'New frame 30 × 20 mm',
      out: true,
    })
    const [made] = framesOf()
    expect(made?.rect).toEqual({ x: 10, y: 10, width: 30, height: 20 })
    expect(getFrameSelection()).toEqual({
      spreadId: 's1',
      frameIds: [made?.id],
    })
    expect(getView().pickedFrame).toBe(made?.id)
    expect(getEditorTool()).toBe('select')
    expect(getHistorySnapshot().undoLabel).not.toBeNull()
    undoBook()
    expect(framesOf()).toHaveLength(0)
  })

  it('under 5 mm either way nothing is made and the tool stays', () => {
    const narrow = press()
    narrow.move(120 + 2 * (MIN_DRAW_MM - 0.5), 130)
    expect(narrow.end()).toBe(true)
    const low = press()
    low.move(200, 70 + 2 * (MIN_DRAW_MM - 0.5))
    low.end()
    expect(framesOf()).toHaveLength(0)
    expect(getEditorTool()).toBe('frame')
    expect(getHistorySnapshot().undoLabel).toBeNull()
  })

  it('exactly 5 mm is made', () => {
    const draw = press()
    draw.move(120 + 2 * MIN_DRAW_MM, 70 + 2 * MIN_DRAW_MM)
    draw.end()
    expect(framesOf()[0]?.rect).toMatchObject({ width: 5, height: 5 })
  })

  it('a click (no drag) makes nothing', () => {
    const draw = press()
    expect(draw.end()).toBe(false)
    expect(framesOf()).toHaveLength(0)
  })

  it('the keys held: Shift draws a square', () => {
    const draw = press()
    draw.move(180, 90, { shiftKey: true, altKey: false })
    draw.end()
    expect(framesOf()[0]?.rect).toEqual({
      x: 10,
      y: 10,
      width: 30,
      height: 30,
    })
  })

  it('Esc drops the frame being drawn: nothing made, the line empty', () => {
    const draw = press()
    draw.move(200, 150)
    draw.cancel()
    expect(getHeld().kind).toBe('none')
    expect(getEditorStatus()).toBe('')
    // dropped, the line is empty at once (the kit's `setStatus(null)`)
    expect(getEditorStatusLine()).toMatchObject({ text: '', out: false })
    expect(framesOf()).toHaveLength(0)
    expect(getEditorTool()).toBe('frame')
  })

  it('a spread that is not drawn: nothing shows, nothing is made', () => {
    const draw = startDraw({ spreadId: 's9', x: 0, y: 0, paper: PAPER })
    draw.move(200, 200)
    expect(getHeld().kind).toBe('none')
    expect(draw.end()).toBe(false)
    expect(framesOf()).toHaveLength(0)
  })
})
