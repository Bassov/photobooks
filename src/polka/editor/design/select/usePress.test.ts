import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  getHistorySnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import { registerKeymap } from '../../../../editor/editorKeymap'
import {
  getEditorTool,
  setEditorTool,
} from '../../../../editor/editorToolStore'
import {
  getFrameSelection,
  resetFrameSelection,
} from '../../../../editor/frameSelection'
import { setSnapOn } from '../../../../editor/gridView'
import { getView, open, pickFrame, resetView } from '../../state/view'
import { getSizingSet } from '../size/useSize'
import { getHeld } from '../state/held'
import {
  choose,
  currentPicks,
  pickedOn,
  selectKeys,
  useMarquee,
  usePress,
} from './usePress'

/** Spread s1 (560 × 210 mm) drawn 1120 px wide from the window's corner: 2 px a millimetre. */
const PAPER = new DOMRect(0, 0, 1120, 420)

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({
              id: 'a',
              rect: { x: 10, y: 10, width: 50, height: 50 },
            }),
            makeFrame({
              id: 'b',
              rect: { x: 100, y: 10, width: 50, height: 50 },
            }),
            makeFrame({
              id: 'c',
              locked: true,
              rect: { x: 200, y: 120, width: 50, height: 50 },
            }),
          ],
        }),
        makeSpread({ id: 's2', frames: [] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  open('s1')
  setSnapOn(false)
})

afterEach(() => {
  // a held press left by a test ends with Esc
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  resetFrameSelection()
  resetView()
  setSnapOn(true)
  resetBookStore()
})

const table = () => renderHook(() => usePress('s1')).result.current
const picks = () => currentPicks('s1')
const pointer = (type: string, x: number, y: number) => {
  window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y }))
}
const key = (k: string, shift = false) => {
  const e = new KeyboardEvent('keydown', {
    key: k,
    shiftKey: shift,
    cancelable: true,
  })
  window.dispatchEvent(e)
  return e
}
const rectOf = (id: string) =>
  getBookStoreSnapshot().book.spreads[1]?.frames.find((f) => f.id === id)?.rect

describe('pickedOn', () => {
  it("is the view's pick, else the selection's frames of that spread", () => {
    const sel = { spreadId: 's1', frameIds: ['a', 'b'] }
    expect(pickedOn('s1', 'c', sel)).toEqual(['c'])
    expect(pickedOn('s1', null, sel)).toEqual(['a', 'b'])
    expect(pickedOn('s2', null, sel)).toEqual([])
    expect(pickedOn('s1', null, null)).toEqual([])
  })
})

describe('choose', () => {
  it("holds the frames in the selection store; the view's pick mirrors one", () => {
    choose('s1', ['a'])
    expect(getView().pickedFrame).toBe('a')
    expect(getFrameSelection()).toEqual({ spreadId: 's1', frameIds: ['a'] })
    choose('s1', ['a', 'b'])
    expect(getView().pickedFrame).toBeNull()
    expect(picks()).toEqual(['a', 'b'])
    choose('s1', [])
    expect(getFrameSelection()).toBeNull()
    expect(picks()).toEqual([])
  })

  it('on a master’s page the store holds its frames; the view keeps no pick of them (rd-prod-w4 P32b)', () => {
    choose('s1', ['a'])
    expect(currentPicks('pa')).toEqual([])
    choose('pa', ['m'])
    expect(getView().pickedFrame).toBeNull()
    expect(currentPicks('pa')).toEqual(['m'])
  })
})

describe('usePress, P23c', () => {
  afterEach(() => {
    setEditorTool('select')
  })

  const frames = () => getBookStoreSnapshot().book.spreads[1]?.frames ?? []

  it('Alt at the press on a frame carries a copy: the frame stays, the copy lands', () => {
    const { onPress, onGrab } = table()
    onPress?.('a', false)
    onGrab?.({ frame: 'a', shift: false, alt: true }, 50, 50, PAPER)
    pointer('pointermove', 90, 50)
    pointer('pointerup', 90, 50)
    expect(rectOf('a')?.x).toBe(10)
    expect(frames()).toHaveLength(4)
    expect(frames()[3]?.rect.x).toBe(30)
  })

  it('the Frame tool’s press on the paper draws a frame; Select’s draws none', () => {
    const { onDraw } = table()
    onDraw?.(300, 300, PAPER)
    pointer('pointermove', 400, 380)
    pointer('pointerup', 400, 380)
    expect(frames()).toHaveLength(3)

    setEditorTool('frame')
    onDraw?.(300, 300, PAPER)
    pointer('pointermove', 400, 380)
    pointer('pointerup', 400, 380)
    expect(frames()).toHaveLength(4)
    expect(frames()[3]?.rect).toEqual({ x: 150, y: 150, width: 50, height: 40 })
    expect(getEditorTool()).toBe('select')
  })

  it('Esc while drawing makes nothing', () => {
    setEditorTool('frame')
    table().onDraw?.(300, 300, PAPER)
    pointer('pointermove', 400, 380)
    key('Escape')
    pointer('pointerup', 400, 380)
    expect(frames()).toHaveLength(3)
  })
})

describe('usePress', () => {
  it('a click picks; Shift click adds and takes away; a press on the table lets go', () => {
    const { onPress } = table()
    onPress?.('a', false)
    expect(picks()).toEqual(['a'])
    onPress?.('b', true)
    expect(picks()).toEqual(['a', 'b'])
    onPress?.('a', true)
    expect(picks()).toEqual(['b'])
    onPress?.('b', true)
    expect(picks()).toEqual([])
    onPress?.('b', false)
    onPress?.(null, true)
    expect(picks()).toEqual(['b'])
    onPress?.(null, false)
    expect(picks()).toEqual([])
  })

  it('a click on one of several keeps the set for a drag; let go undragged, it alone stays', () => {
    const { onPress, onGrab } = table()
    choose('s1', ['a', 'b'])
    onPress?.('b', false)
    expect(picks()).toEqual(['a', 'b'])
    onGrab?.({ frame: 'b', shift: false }, 300, 100, PAPER)
    pointer('pointerup', 300, 100)
    expect(picks()).toEqual(['b'])
  })

  it('a drag of a set moves every picked frame by one delta and keeps the set', () => {
    const { onPress, onGrab } = table()
    choose('s1', ['a', 'b'])
    onPress?.('a', false)
    onGrab?.({ frame: 'a', shift: false }, 50, 50, PAPER)
    pointer('pointermove', 70, 50)
    pointer('pointerup', 70, 50)
    expect(rectOf('a')?.x).toBe(20)
    expect(rectOf('b')?.x).toBe(110)
    expect(picks()).toEqual(['a', 'b'])
    expect(getHistorySnapshot().undoLabel).toBe('Move frames')
  })

  it('Esc while a frame is held puts it back and keeps it picked; the keys do not hear it', () => {
    const off = registerKeymap(selectKeys())
    const { onPress, onGrab } = table()
    onPress?.('a', false)
    onGrab?.({ frame: 'a', shift: false }, 50, 50, PAPER)
    pointer('pointermove', 90, 90)
    expect(rectOf('a')?.x).toBe(30)
    expect(key('Escape').defaultPrevented).toBe(true)
    expect(rectOf('a')?.x).toBe(10)
    expect(picks()).toEqual(['a'])
    // the press is over: later moves move nothing
    pointer('pointermove', 200, 200)
    expect(rectOf('a')?.x).toBe(10)
    off()
  })

  it('a Shift press on a frame toggles it and moves nothing', () => {
    const { onPress, onGrab } = table()
    onPress?.('a', true)
    onGrab?.({ frame: 'a', shift: true }, 50, 50, PAPER)
    pointer('pointermove', 90, 90)
    pointer('pointerup', 90, 90)
    expect(rectOf('a')?.x).toBe(10)
    expect(picks()).toEqual(['a'])
  })

  it('a handle of the one picked frame sizes it: one step `Size frame`', () => {
    const { onPress, onGrab } = table()
    onPress?.('a', false)
    // a's lower right corner at (120, 120) px
    onGrab?.({ handle: 'se' }, 120, 120, PAPER)
    pointer('pointermove', 140, 130)
    pointer('pointerup', 140, 130)
    expect(rectOf('a')).toEqual({ x: 10, y: 10, width: 60, height: 55 })
    expect(getHistorySnapshot().undoLabel).toBe('Size frame')
    expect(picks()).toEqual(['a'])
    expect(getHeld().kind).toBe('none')
    expect(getSizingSet()).toBeNull()
  })

  it('a handle press on a locked frame picked alone sizes and moves nothing', () => {
    const { onPress, onGrab } = table()
    onPress?.('c', false)
    // c's lower right corner at (500, 340)
    onGrab?.({ handle: 'se' }, 500, 340, PAPER)
    pointer('pointermove', 540, 380)
    pointer('pointerup', 540, 380)
    expect(rectOf('c')).toEqual({ x: 200, y: 120, width: 50, height: 50 })
    expect(getHistorySnapshot().undoLabel).toBeNull()
  })

  it('a handle press with no pick, or with several, sizes nothing', () => {
    const { onGrab } = table()
    onGrab?.({ handle: 'se' }, 120, 120, PAPER)
    pointer('pointermove', 160, 160)
    pointer('pointerup', 160, 160)
    choose('s1', ['a', 'b'])
    onGrab?.({ handle: 'se' }, 120, 120, PAPER)
    pointer('pointermove', 160, 160)
    pointer('pointerup', 160, 160)
    expect(rectOf('a')).toEqual({ x: 10, y: 10, width: 50, height: 50 })
    expect(getHistorySnapshot().undoLabel).toBeNull()
  })

  it('Esc while sizing puts the frame back with no step', () => {
    const { onPress, onGrab } = table()
    onPress?.('a', false)
    onGrab?.({ handle: 'se' }, 120, 120, PAPER)
    pointer('pointermove', 160, 160)
    expect(key('Escape').defaultPrevented).toBe(true)
    expect(rectOf('a')?.width).toBe(50)
    expect(getHistorySnapshot().undoLabel).toBeNull()
  })

  it("a handle the product's hit test does not find moves the frame; a set's handle does nothing", () => {
    const { onPress, onGrab } = table()
    onPress?.('a', false)
    // the middle of a: the kit's hit was another handle's, the product reads none
    onGrab?.({ handle: 'se' }, 70, 70, PAPER)
    pointer('pointermove', 90, 70)
    pointer('pointerup', 90, 70)
    expect(rectOf('a')).toMatchObject({ x: 20, width: 50 })
    choose('s1', ['a', 'b'])
    onGrab?.({ handle: 'se' }, 140, 120, PAPER)
    pointer('pointermove', 180, 160)
    pointer('pointerup', 180, 160)
    expect(rectOf('b')).toMatchObject({ x: 100, width: 50 })
  })

  it('gives the table the turn places of the one picked frame; a click there picks what lies under', () => {
    const view = document.createElement('div')
    view.className = 'pk-table-view'
    const other = document.createElement('span')
    other.dataset.frame = 'b'
    view.append(other)
    document.body.append(view)
    const { turn, onPress } = table()
    expect(turn?.place).toBeNull()
    onPress?.('a', false)
    // 12 px out of a's upper right corner (120, 20)
    let took = false
    act(() => {
      took = turn?.press(132, 8, other, PAPER, false) ?? false
    })
    expect(took).toBe(true)
    pointer('pointerup', 132, 8)
    expect(picks()).toEqual(['b'])
    view.remove()
  })

  it('a marquee picks every frame it touches, its box in fractions while held; Shift keeps the earlier', () => {
    const marquee = renderHook(() => useMarquee())
    const { onPress, onGrab } = table()
    onPress?.(null, false)
    onGrab?.({ marquee: true, shift: false }, 0, 0, PAPER)
    pointer('pointermove', 2, 1)
    expect(marquee.result.current).toBeNull()
    act(() => {
      pointer('pointermove', 240, 40)
    })
    expect(picks()).toEqual(['a', 'b'])
    expect(getHeld().kind).toBe('marquee')
    expect(marquee.result.current).toEqual({
      x: 0,
      y: 0,
      w: 120 / 560,
      h: 20 / 210,
    })
    act(() => {
      pointer('pointerup', 240, 40)
    })
    expect(marquee.result.current).toBeNull()
    expect(getHeld().kind).toBe('none')

    choose('s1', ['a'])
    onPress?.(null, true)
    onGrab?.({ marquee: true, shift: true }, 1120, 420, PAPER)
    pointer('pointermove', 420, 260)
    expect(picks()).toEqual(['a', 'c'])
    pointer('pointerup', 420, 260)
  })

  it('Esc mid-marquee restores the earlier selection', () => {
    const { onPress, onGrab } = table()
    choose('s1', ['c'])
    onPress?.(null, false)
    onGrab?.({ marquee: true, shift: false }, 0, 0, PAPER)
    pointer('pointermove', 240, 40)
    expect(picks()).toEqual(['a', 'b'])
    key('Escape')
    expect(picks()).toEqual(['c'])
  })

  it('a marquee on a paper away from the corner: its box from the press, past 3 px; it follows the pointer back', () => {
    // the paper's corner at (100, 50): 2 px a millimetre; the press at (10, 5) mm
    const paper = new DOMRect(100, 50, 1120, 420)
    const marquee = renderHook(() => useMarquee())
    const { onPress, onGrab } = table()
    onPress?.(null, false)
    onGrab?.({ marquee: true, shift: false }, 120, 60, paper)
    pointer('pointermove', 122, 61)
    expect(getHeld().kind).toBe('none')
    act(() => {
      // exactly 3 px: the marquee starts
      pointer('pointermove', 123, 60)
    })
    expect(getHeld().kind).toBe('marquee')
    act(() => {
      pointer('pointermove', 340, 90)
    })
    expect(picks()).toEqual(['a', 'b'])
    const box = marquee.result.current
    expect((box?.x ?? 0) * 560).toBeCloseTo(10)
    expect((box?.y ?? 0) * 210).toBeCloseTo(5)
    expect((box?.w ?? 0) * 560).toBeCloseTo(110)
    expect((box?.h ?? 0) * 210).toBeCloseTo(15)
    act(() => {
      // back near the press: a small box that touches nothing
      pointer('pointermove', 121, 61)
    })
    expect(picks()).toEqual([])
    expect((marquee.result.current?.w ?? 0) * 560).toBeCloseTo(0.5)
    act(() => {
      key('Escape')
    })
    expect(marquee.result.current).toBeNull()
    expect(getHeld().kind).toBe('none')
  })

  it('a Shift marquee over a picked frame lists it once', () => {
    const { onPress, onGrab } = table()
    choose('s1', ['a'])
    onPress?.(null, true)
    onGrab?.({ marquee: true, shift: true }, 0, 0, PAPER)
    pointer('pointermove', 240, 40)
    expect(picks()).toEqual(['a', 'b'])
    pointer('pointerup', 240, 40)
  })

  it('a plain press on a frame outside the picked set picks it alone', () => {
    const { onPress } = table()
    choose('s1', ['a', 'b'])
    onPress?.('c', false)
    expect(picks()).toEqual(['c'])
  })

  it('a cancelled pointer puts the frame back; later moves move nothing', () => {
    const { onPress, onGrab } = table()
    onPress?.('a', false)
    onGrab?.({ frame: 'a', shift: false }, 50, 50, PAPER)
    pointer('pointermove', 90, 50)
    expect(rectOf('a')?.x).toBe(30)
    pointer('pointercancel', 90, 50)
    expect(rectOf('a')?.x).toBe(10)
    pointer('pointermove', 150, 50)
    expect(rectOf('a')?.x).toBe(10)
  })

  it('a new press while one is held ends the first: its frame goes back', () => {
    const { onPress, onGrab } = table()
    onPress?.('a', false)
    onGrab?.({ frame: 'a', shift: false }, 50, 50, PAPER)
    pointer('pointermove', 90, 50)
    onPress?.('b', false)
    onGrab?.({ frame: 'b', shift: false }, 250, 50, PAPER)
    expect(rectOf('a')?.x).toBe(10)
    pointer('pointermove', 270, 50)
    pointer('pointerup', 270, 50)
    expect(rectOf('a')?.x).toBe(10)
    expect(rectOf('b')?.x).toBe(110)
  })

  it('a marquee off any spread draws nothing', () => {
    const { onGrab } = renderHook(() => usePress('nope')).result.current
    onGrab?.({ marquee: true, shift: false }, 0, 0, PAPER)
    pointer('pointermove', 240, 40)
    expect(getHeld().kind).toBe('none')
  })
})

describe('selectKeys', () => {
  it('Esc lets the picked frames go; with none it leaves Esc to others', () => {
    const off = registerKeymap(selectKeys())
    choose('s1', ['a', 'b'])
    expect(key('Escape').defaultPrevented).toBe(true)
    expect(picks()).toEqual([])
    expect(key('Escape').defaultPrevented).toBe(false)
    off()
  })

  it('arrows move the picked frames 1 mm, with Shift 10 mm, one step each', () => {
    const off = registerKeymap(selectKeys())
    pickFrame('a')
    expect(key('ArrowRight').defaultPrevented).toBe(true)
    key('ArrowDown')
    key('ArrowLeft', true)
    key('ArrowUp', true)
    expect(rectOf('a')).toMatchObject({ x: 1, y: 1 })
    expect(getHistorySnapshot().undoLabel).toBe('Nudge frame')
    choose('s1', [])
    expect(key('ArrowRight').defaultPrevented).toBe(false)
    off()
  })

  it('no key acts while a press is held', () => {
    const off = registerKeymap(selectKeys())
    const { onPress, onGrab } = table()
    onPress?.('a', false)
    onGrab?.({ frame: 'a', shift: false }, 50, 50, PAPER)
    expect(key('ArrowRight').defaultPrevented).toBe(false)
    expect(rectOf('a')?.x).toBe(10)
    pointer('pointerup', 50, 50)
    off()
  })
})
