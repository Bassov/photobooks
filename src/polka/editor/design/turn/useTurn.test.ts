import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Frame } from '../../../../core'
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
import {
  getEditorStatus,
  getEditorStatusLine,
  setEditorStatus,
} from '../../../../editor/editorStatus'
import { setEditorTool } from '../../../../editor/editorToolStore'
import { cursorFor, turnImage } from '../../../kitDesign'
import { startSize } from '../size/useSize'
import { cropIn } from '../state/crop'
import { getHeld, hold, letGo } from '../state/held'
import { stopTyping, typeIn } from '../state/typing'
import {
  angleStatus,
  placeAt,
  startTurn,
  TURN_WORD,
  useTurn,
  type TurnDeps,
} from './useTurn'

/** Spread s1 (560 × 210 mm) drawn 1120 px wide: 2 px a millimetre. */
const PAPER = new DOMRect(0, 0, 1120, 420)
/** Frame a: 50 × 50 mm at (10, 10), on the screen 100 px about (70, 70). */
const MIDDLE = { x: 70, y: 70 }
/** 12 px out of a's upper right corner along both sides. */
const NE = { x: 132, y: 8 }

function reset(frames: Frame[]) {
  resetBookStore({
    book: makeBook({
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

const frame = (over: Partial<Frame> = {}) =>
  makeFrame({ id: 'a', rect: { x: 10, y: 10, width: 50, height: 50 }, ...over })

let view: HTMLElement
let spot: HTMLElement

beforeEach(() => {
  reset([frame()])
  view = document.createElement('div')
  view.className = 'pk-table-view'
  spot = document.createElement('span')
  view.append(spot)
  document.body.append(view)
})

afterEach(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  view.remove()
  setEditorTool('select')
  setEditorStatus('')
  letGo()
  resetBookStore()
})

const angle = () =>
  getBookStoreSnapshot().book.spreads[1]?.frames[0]?.rotationDeg ?? 0
const undo = () => getHistorySnapshot().undoLabel
const pointer = (type: string, x: number, y: number, shiftKey = false) => {
  window.dispatchEvent(
    new MouseEvent(type, { clientX: x, clientY: y, shiftKey }),
  )
}
/** The point `r` px from the middle at `deg` clockwise from the upper right corner's direction. */
const around = (deg: number, r = Math.hypot(62, 62)) => {
  const a = Math.atan2(NE.y - MIDDLE.y, NE.x - MIDDLE.x) + (deg * Math.PI) / 180
  return { x: MIDDLE.x + r * Math.cos(a), y: MIDDLE.y + r * Math.sin(a) }
}
const root = document.documentElement
const cursorVar = () => root.style.getPropertyValue('--pk-turn-cursor')

describe('placeAt', () => {
  const at = (x: number, y: number, target: EventTarget | null = spot) =>
    placeAt('s1', ['a'], x, y, target, PAPER)

  it("beside a corner of the one picked frame: the corner and the kit's image", () => {
    expect(at(NE.x, NE.y)).toEqual({ id: 'a', corner: 'ne', image: 0 })
    expect(at(8, 132)).toEqual({ id: 'a', corner: 'sw', image: 180 })
    expect(at(132, 132)?.corner).toBe('se')
    expect(at(8, 8)?.corner).toBe('nw')
  })

  it('a turned frame: the corner in its own axes, the image turned with it', () => {
    reset([frame({ rotationDeg: 30 })])
    const p = at(...(Object.values(around(30)) as [number, number]))
    expect(p).toEqual({ id: 'a', corner: 'ne', image: turnImage('ne', 30) })
  })

  it('none on the frame, on a handle, far off, off the table, or with no element', () => {
    expect(at(70, 70)).toBeNull()
    expect(at(122, 18)).toBeNull()
    expect(at(170, 8)).toBeNull()
    const hit = document.createElement('span')
    hit.dataset.hit = 'ne'
    view.append(hit)
    expect(at(NE.x, NE.y, hit)).toBeNull()
    expect(at(NE.x, NE.y, document.body)).toBeNull()
    expect(at(NE.x, NE.y, null)).toBeNull()
    view.dataset.hand = ''
    expect(at(NE.x, NE.y)).toBeNull()
  })

  it('none with no pick or several, a locked frame, another tool or a held gesture', () => {
    expect(placeAt('s1', [], NE.x, NE.y, spot, PAPER)).toBeNull()
    expect(placeAt('s1', ['a', 'b'], NE.x, NE.y, spot, PAPER)).toBeNull()
    expect(placeAt('s1', ['zz'], NE.x, NE.y, spot, PAPER)).toBeNull()
    setEditorTool('frame')
    expect(at(NE.x, NE.y)).toBeNull()
    setEditorTool('select')
    hold({ kind: 'move', snap: null, carried: [] })
    expect(at(NE.x, NE.y)).toBeNull()
    letGo()
    typeIn({ frameId: 'a', at: 0, from: 0, key: 'k' })
    expect(at(NE.x, NE.y)).toBeNull()
    stopTyping()
    cropIn('a')
    expect(at(NE.x, NE.y)).toBeNull()
    cropIn(null)
    expect(at(NE.x, NE.y)).not.toBeNull()
    reset([frame({ locked: true })])
    expect(at(NE.x, NE.y)).toBeNull()
  })

  it('a frame with one short side on the screen shows no place; the set a sizing drag holds decides', () => {
    // 50 × 20 mm: 100 × 40 px, one side short
    reset([frame({ rect: { x: 10, y: 10, width: 50, height: 20 } })])
    expect(at(132, 8)).toBeNull()
    const size = startSize({
      spreadId: 's1',
      id: 'a',
      handle: 'e',
      x: 120,
      y: 40,
      paper: PAPER,
    })
    size.move(124, 40, { shiftKey: false, altKey: false })
    letGo()
    // held `sides`: still none
    expect(at(140, 8)).toBeNull()
    size.end()
  })
})

const start = (shift = false, onClick = vi.fn()) => {
  const ac = startTurn({
    spreadId: 's1',
    place: { id: 'a', corner: 'ne', image: 0 },
    x: NE.x,
    y: NE.y,
    shift,
    paper: PAPER,
    onClick,
  })
  return { ac, onClick }
}

describe('startTurn', () => {
  it('turns from the press in whole degrees; the status line and the image follow; one step `Turn frame`', () => {
    start()
    // under 3 px: not yet a turn
    pointer('pointermove', NE.x + 1, NE.y + 1)
    expect(root.classList.contains('pk-turning')).toBe(false)
    const six = around(6.3)
    pointer('pointermove', six.x, six.y)
    expect(angle()).toBe(6)
    expect(getEditorStatus()).toBe('Angle 6°')
    expect(root.classList.contains('pk-turning')).toBe(true)
    expect(cursorVar()).toBe(cursorFor(turnImage('ne', 6), true))
    const ten = around(9.6)
    pointer('pointermove', ten.x, ten.y)
    pointer('pointermove', ten.x, ten.y)
    expect(angle()).toBe(10)
    pointer('pointerup', ten.x, ten.y)
    expect(root.classList.contains('pk-turning')).toBe(false)
    expect(cursorVar()).toBe('')
    expect(getEditorStatus()).toBe('')
    // let go, the angle's sentence leaves with the kit's fade (M345)
    expect(getEditorStatusLine()).toMatchObject({
      text: 'Angle 10°',
      out: true,
    })
    expect(undo()).toBe(TURN_WORD)
    undoBook()
    expect(angle()).toBe(0)
    expect(undo()).toBeNull()
  })

  it('Shift steps 15°, as it goes down and up while turning; −180 reads 180', () => {
    start(true)
    const p = around(-20)
    pointer('pointermove', p.x, p.y, true)
    expect(getEditorStatus()).toBe('Angle −15°')
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift' }))
    expect(getEditorStatus()).toBe('Angle −20°')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }))
    expect(getEditorStatus()).toBe('Angle −15°')
    // another key does nothing while the frame turns
    const other = new KeyboardEvent('keydown', { key: 'a', cancelable: true })
    window.dispatchEvent(other)
    expect(other.defaultPrevented).toBe(true)
    pointer('pointerup', p.x, p.y)
    expect(angle()).toBe(345)
    undoBook()
    const half = around(-180)
    start()
    pointer('pointermove', half.x, half.y)
    expect(getEditorStatus()).toBe('Angle 180°')
    pointer('pointerup', half.x, half.y)
  })

  it('a frame at 4.5° reads 5° at the first step', () => {
    reset([frame({ rotationDeg: 4.5 })])
    startTurn({
      spreadId: 's1',
      place: { id: 'a', corner: 'ne', image: 0 },
      x: 100,
      y: 70,
      shift: false,
      paper: PAPER,
      onClick: vi.fn(),
    })
    pointer('pointermove', 110, 70)
    expect(getEditorStatus()).toBe(angleStatus(5))
    expect(angle()).toBe(5)
    pointer('pointerup', 110, 70)
  })

  it('Esc while turning gives the angle back with no step; the keys before the press pass', () => {
    start()
    const early = new KeyboardEvent('keydown', { key: 'a', cancelable: true })
    window.dispatchEvent(early)
    expect(early.defaultPrevented).toBe(false)
    const p = around(40)
    pointer('pointermove', p.x, p.y)
    expect(angle()).toBe(40)
    const esc = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    })
    window.dispatchEvent(esc)
    expect(esc.defaultPrevented).toBe(true)
    expect(angle()).toBe(0)
    // given back, the line is empty at once (the kit's `setStatus(null)`)
    expect(getEditorStatusLine()).toMatchObject({ text: '', out: false })
    expect(undo()).toBeNull()
    expect(root.classList.contains('pk-turning')).toBe(false)
    // later moves turn nothing
    pointer('pointermove', NE.x, NE.y + 40)
    expect(angle()).toBe(0)
  })

  it('a lost pointer or the window losing focus gives the angle back', () => {
    start()
    const p = around(25)
    pointer('pointermove', p.x, p.y)
    window.dispatchEvent(new Event('blur'))
    expect(angle()).toBe(0)
    start()
    pointer('pointermove', p.x, p.y)
    window.dispatchEvent(new Event('pointercancel'))
    expect(angle()).toBe(0)
    expect(undo()).toBeNull()
  })

  it('let go under 3 px: a click on what lies under, no turn', () => {
    const { onClick } = start()
    pointer('pointerup', NE.x, NE.y)
    expect(onClick).toHaveBeenCalledOnce()
    expect(angle()).toBe(0)
    expect(undo()).toBeNull()
  })

  it('a frame gone or locked at the press: no turn', () => {
    reset([frame({ locked: true })])
    expect(start().ac).toBeNull()
  })

  it('3 px is a turn; one along the radius turns nothing and writes no step', () => {
    setEditorStatus('Before')
    const exact = start()
    pointer('pointermove', NE.x + 3, NE.y)
    expect(root.classList.contains('pk-turning')).toBe(true)
    expect(getHeld()).toEqual({ kind: 'turn', snap: null, carried: [] })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(exact.onClick).not.toHaveBeenCalled()
    const { onClick } = start()
    // out along the radius from the middle: the direction stays
    pointer('pointermove', NE.x + 2, NE.y - 2)
    expect(root.classList.contains('pk-turning')).toBe(false)
    pointer('pointermove', NE.x + 3, NE.y - 3)
    expect(root.classList.contains('pk-turning')).toBe(true)
    pointer('pointerup', NE.x + 3, NE.y - 3)
    expect(angle()).toBe(0)
    expect(undo()).toBeNull()
    expect(onClick).not.toHaveBeenCalled()
    expect(getHeld().kind).toBe('none')
    expect(getEditorStatus()).toBe('')
  })

  it('a click leaves the status line and a held gesture of others alone', () => {
    setEditorStatus('Before')
    start()
    pointer('pointerup', NE.x, NE.y)
    expect(getEditorStatus()).toBe('Before')
  })

  it('back at the press, the angle returns to where it began', () => {
    start()
    const p = around(30)
    pointer('pointermove', p.x, p.y)
    expect(angle()).toBe(30)
    pointer('pointermove', NE.x + 1, NE.y)
    expect(angle()).toBe(0)
    pointer('pointerup', NE.x + 1, NE.y)
  })

  it('the keys while turning stop at the window: nothing under hears them; another key is not Shift', () => {
    const heard = vi.fn()
    document.body.addEventListener('keydown', heard)
    document.body.addEventListener('keyup', heard)
    start()
    const p = around(-20)
    pointer('pointermove', p.x, p.y)
    const fire = (type: string, k: string) => {
      document.body.dispatchEvent(
        new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }),
      )
    }
    fire('keydown', 'a')
    expect(getEditorStatus()).toBe('Angle −20°')
    fire('keydown', 'Shift')
    expect(getEditorStatus()).toBe('Angle −15°')
    fire('keyup', 'Shift')
    expect(getEditorStatus()).toBe('Angle −20°')
    fire('keydown', 'Escape')
    expect(heard).not.toHaveBeenCalled()
    expect(angle()).toBe(0)
    document.body.removeEventListener('keydown', heard)
    document.body.removeEventListener('keyup', heard)
  })

  it('a pointer on the middle keeps the last angle', () => {
    start()
    const p = around(12)
    pointer('pointermove', p.x, p.y)
    pointer('pointermove', MIDDLE.x, MIDDLE.y)
    expect(angle()).toBe(12)
    pointer('pointerup', MIDDLE.x, MIDDLE.y)
  })
})

describe('useTurn', () => {
  const deps: TurnDeps = { picks: () => ['a'], click: vi.fn() }

  it('hover shows the place and its cursor; leave clears it; a press there turns', () => {
    const { result } = renderHook(() => useTurn('s1', deps))
    expect(result.current.place).toBeNull()
    expect(result.current.cursor).toBeNull()
    act(() => {
      result.current.hover(NE.x, NE.y, spot, PAPER)
    })
    expect(result.current.place).toEqual({ id: 'a', corner: 'ne', image: 0 })
    expect(result.current.cursor).toBe(cursorFor(0, false))
    const same = result.current
    act(() => {
      result.current.hover(NE.x + 1, NE.y, spot, PAPER)
    })
    expect(result.current).toBe(same)
    act(() => {
      result.current.hover(8, 132, spot, PAPER)
    })
    expect(result.current.place?.corner).toBe('sw')
    act(() => {
      result.current.leave()
    })
    expect(result.current.place).toBeNull()
    act(() => {
      result.current.hover(NE.x, NE.y, spot, PAPER)
    })
    let took = false
    act(() => {
      took = result.current.press(NE.x, NE.y, spot, PAPER, false)
    })
    expect(took).toBe(true)
    expect(result.current.place).toBeNull()
    // the hover gives way while the turn runs
    act(() => {
      result.current.hover(NE.x, NE.y, spot, PAPER)
    })
    expect(result.current.place).toBeNull()
    const p = around(8)
    pointer('pointermove', p.x, p.y)
    pointer('pointerup', p.x, p.y)
    expect(angle()).toBe(8)
  })

  it('a press elsewhere is left to the table; a click in a place is a press on what lies under', () => {
    const click = vi.fn()
    const { result } = renderHook(() =>
      useTurn('s1', { picks: () => ['a'], click }),
    )
    expect(result.current.press(70, 70, spot, PAPER, false)).toBe(false)
    const frameBox = document.createElement('span')
    frameBox.dataset.frame = 'b'
    view.append(frameBox)
    act(() => {
      result.current.press(NE.x, NE.y, frameBox, PAPER, true)
    })
    pointer('pointerup', NE.x, NE.y)
    expect(click).toHaveBeenCalledWith('s1', 'b', true)
    // under it lies nothing that takes a press: no click
    click.mockClear()
    act(() => {
      result.current.press(NE.x, NE.y, spot, PAPER, false)
    })
    pointer('pointerup', NE.x, NE.y)
    expect(click).toHaveBeenCalledWith('s1', null, false)
  })
})
