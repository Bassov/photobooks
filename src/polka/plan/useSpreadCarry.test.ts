import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import {
  getSpreadIdsSnapshot,
  resetBookStore,
  undoBook,
} from '../../editor/bookStore'
import { clearToasts, editorToasts } from '../editor/state/toasts'
import {
  carries,
  dropSpread,
  movedWords,
  shiftOf,
  spreadGapAt,
  takes,
  toIndex,
  useSpreadCarry,
} from './useSpreadCarry'

const ids = () => [...getSpreadIdsSnapshot()]
const toasts = () =>
  editorToasts.visible.map((t) => ({ text: t.text, act: t.action?.label }))

function seed() {
  resetBookStore({
    book: makeBook({
      spreads: ['a', 'b', 'c', 'd'].map((id) => makeSpread({ id, frames: [] })),
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
}

const rect = (x: number, y: number, w: number, h: number) =>
  ({
    x,
    y,
    left: x,
    top: y,
    width: w,
    height: h,
    right: x + w,
    bottom: y + h,
    toJSON: () => ({}),
  }) as DOMRect

function need<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('missing')
  return v
}

const place = (el: Element, r: DOMRect) => {
  el.getBoundingClientRect = () => r
}

/** The whole book in three columns of cells 100 wide, 18 apart, rows 148 apart, papers 100 × 80: the cover, the
 *  front endpaper, four spreads (`1`, `2–3`, `4–5`, `6`), the back endpaper. Row 0: cover, endpaper, spread 0;
 *  row 1: spreads 1, 2, 3; row 2: the back endpaper. The wrap stands at 10, 20. */
function stubBook() {
  const root = document.createElement('div')
  const plan = root.appendChild(document.createElement('section'))
  plan.className = 'pk-flatplan'
  const wrap = plan.appendChild(document.createElement('div'))
  wrap.className = 'pk-fp-wrap'
  place(wrap, rect(10, 20, 400, 500))
  const grid = wrap.appendChild(document.createElement('div'))
  grid.className = 'pk-fp-grid'
  for (let k = 0; k < 7; k++) {
    const cell = grid.appendChild(document.createElement('div'))
    cell.className = 'pk-fp-cell'
    const left = 10 + (k % 3) * 118
    const top = 20 + Math.floor(k / 3) * 148
    place(cell, rect(left, top, 100, 130))
    const paper = cell.appendChild(document.createElement('div'))
    paper.className = 'pk-fp-paper'
    place(paper, rect(left, top, 100, 80))
  }
  document.body.appendChild(root)
  return { root, grid }
}

/** The pointer's x over gap `left` (its line's left edge in the wrap). */
const lineX = (left: number) => 10 + left + 1.5

describe('the ends rule', () => {
  it('page 1 and the last page are not carried; the pairs between are', () => {
    expect(carries(0, 4)).toBe(false)
    expect(carries(1, 4)).toBe(true)
    expect(carries(2, 4)).toBe(true)
    expect(carries(3, 4)).toBe(false)
    expect(carries(-1, 4)).toBe(false)
  })

  it('the gaps from after page 1 to before the last page take a spread, never beside its own place', () => {
    expect(takes(0, 2, 5)).toBe(false)
    expect(takes(1, 2, 5)).toBe(true)
    expect(takes(2, 2, 5)).toBe(false)
    expect(takes(3, 2, 5)).toBe(false)
    expect(takes(4, 2, 5)).toBe(true)
    expect(takes(5, 2, 5)).toBe(false)
  })

  it('toIndex: a gap after its place is one less once it has left', () => {
    expect(toIndex(2, 1)).toBe(1)
    expect(toIndex(2, 4)).toBe(3)
  })

  it('movedWords: before the spread at the gap, after the pair before the last page', () => {
    expect(movedWords(1, 3, 5)).toBe('Pages 2–3 moved before 6–7')
    expect(movedWords(3, 1, 5)).toBe('Pages 6–7 moved before 2–3')
    expect(movedWords(1, 4, 5)).toBe('Pages 2–3 moved after 6–7')
  })
})

describe('shiftOf', () => {
  it('reads the translation of a 2D matrix; none or another form shifts nothing', () => {
    expect(shiftOf('matrix(1, 0, 0, 1, 2.5, -4)')).toEqual({ x: 2.5, y: -4 })
    expect(shiftOf('none')).toEqual({ x: 0, y: 0 })
    expect(shiftOf('')).toEqual({ x: 0, y: 0 })
    expect(shiftOf('matrix(1, 0, 0, 1)')).toEqual({ x: 0, y: 0 })
    expect(shiftOf('xmatrix(1, 0, 0, 1, 2, 3)')).toEqual({ x: 0, y: 0 })
    expect(shiftOf('matrix(1, 0, 0, 1, 2, 3) ')).toEqual({ x: 0, y: 0 })
  })
})

describe('dropSpread', () => {
  beforeEach(seed)
  afterEach(() => {
    clearToasts()
    resetBookStore()
  })

  it('moves the spread in one step, told by a toast with Undo', () => {
    expect(dropSpread(1, 3)).toBe(true)
    expect(ids()).toEqual(['a', 'c', 'b', 'd'])
    expect(toasts()).toEqual([
      { text: 'Pages 2–3 moved after 4–5', act: 'Undo' },
    ])
    undoBook()
    expect(ids()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('moves a spread earlier', () => {
    expect(dropSpread(2, 1)).toBe(true)
    expect(ids()).toEqual(['a', 'c', 'b', 'd'])
    expect(toasts()).toEqual([
      { text: 'Pages 4–5 moved before 2–3', act: 'Undo' },
    ])
  })

  it('refuses the ends, the gaps at the ends and beside its place, and an unknown spread', () => {
    expect(dropSpread(0, 2)).toBe(false)
    expect(dropSpread(3, 1)).toBe(false)
    expect(dropSpread(1, 0)).toBe(false)
    expect(dropSpread(2, 4)).toBe(false)
    expect(dropSpread(1, 2)).toBe(false)
    expect(dropSpread(9, 2)).toBe(false)
    expect(ids()).toEqual(['a', 'b', 'c', 'd'])
    expect(toasts()).toEqual([])
  })
})

describe('spreadGapAt', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('between two spreads of a row: the line after the first, as tall as the paper, the cells beside it', () => {
    const { grid } = stubBook()
    // spreads 1 | 2: after cell 3 (left 10 + 100 in the wrap's 0) + 7.5
    expect(spreadGapAt(grid, 2, 4, lineX(107.5), 20 + 148 + 90)).toEqual({
      at: 2,
      l: 3,
      r: 4,
      left: 107.5,
      top: 148,
      height: 80,
    })
    // 9 px off still finds it, 10 px off does not
    expect(spreadGapAt(grid, 2, 4, lineX(107.5) + 9, 20 + 148 + 90)?.at).toBe(2)
    expect(spreadGapAt(grid, 2, 4, lineX(107.5) + 10, 20 + 148 + 90)).toBe(null)
  })

  it('a row break: after the row end or before the next row, whichever the pointer is at', () => {
    const { grid } = stubBook()
    expect(spreadGapAt(grid, 2, 4, lineX(343.5), 20 + 40)).toEqual({
      at: 1,
      l: 2,
      r: null,
      left: 343.5,
      top: 0,
      height: 80,
    })
    expect(spreadGapAt(grid, 2, 4, lineX(-10.5), 20 + 148 + 40)).toEqual({
      at: 1,
      l: null,
      r: 3,
      left: -10.5,
      top: 148,
      height: 80,
    })
  })

  it('two cells 1 px apart in height stand in two rows', () => {
    const { grid } = stubBook()
    const cell = need(grid.children[4])
    place(cell, rect(128, 169, 100, 130))
    place(need(cell.firstElementChild), rect(128, 169, 100, 80))
    // gap 2 between spreads 1 and 2: the line after spread 1's row end
    expect(spreadGapAt(grid, 2, 4, lineX(107.5), 20 + 148 + 90)?.r).toBe(null)
  })

  it('the row: from its top to 10 px under the cell', () => {
    const { grid } = stubBook()
    const x = lineX(107.5)
    expect(spreadGapAt(grid, 2, 4, x, 20 + 148 - 1)).toBe(null)
    expect(spreadGapAt(grid, 2, 4, x, 20 + 148)?.at).toBe(2)
    expect(spreadGapAt(grid, 2, 4, x, 20 + 148 + 140)?.at).toBe(2)
    expect(spreadGapAt(grid, 2, 4, x, 20 + 148 + 141)).toBe(null)
  })

  it('no gap before page 1 nor after the last page', () => {
    const { grid } = stubBook()
    // the front endpaper | spread 0, row 0
    expect(spreadGapAt(grid, 2, 4, lineX(225.5), 20 + 40)).toBe(null)
    // spread 3 | the back endpaper (row end, row 1; next row start, row 2)
    expect(spreadGapAt(grid, 2, 4, lineX(343.5), 20 + 148 + 40)).toBe(null)
    expect(spreadGapAt(grid, 2, 4, lineX(-10.5), 20 + 296 + 40)).toBe(null)
  })

  it('the nearer of two gaps in reach wins; a tie keeps the first', () => {
    const { grid } = stubBook()
    // spread 2 squeezed to nothing at x 112: gap 2's line middle at 110 + 7.5 + 1.5 = 119, gap 3's at 121
    const cell = need(grid.children[4])
    place(cell, rect(112, 168, 0, 130))
    place(need(cell.firstElementChild), rect(112, 168, 0, 80))
    expect(spreadGapAt(grid, 2, 4, 119.5, 20 + 148 + 40)?.at).toBe(2)
    expect(spreadGapAt(grid, 2, 4, 120.5, 20 + 148 + 40)?.at).toBe(3)
    expect(spreadGapAt(grid, 2, 4, 120, 20 + 148 + 40)?.at).toBe(2)
  })

  it('a cell with no paper is measured by its own box; no wrap, no gap', () => {
    const { grid } = stubBook()
    const cell = grid.children[3]
    cell?.replaceChildren()
    expect(spreadGapAt(grid, 2, 4, lineX(107.5), 20 + 148 + 90)?.height).toBe(
      130,
    )
    const lone = document.createElement('div')
    expect(spreadGapAt(lone, 2, 4, 0, 0)).toBe(null)
    // missing cells are skipped
    expect(spreadGapAt(grid, 2, 9, lineX(107.5), 20 + 148 + 90)?.at).toBe(2)
  })
})

const pointer = (type: string, x: number, y: number, pointerId = 1) => {
  act(() => {
    window.dispatchEvent(
      new PointerEvent(type, { clientX: x, clientY: y, pointerId }),
    )
  })
}

describe('useSpreadCarry', () => {
  let under: Element | null = null
  beforeEach(() => {
    seed()
    under = null
    document.elementFromPoint = () => under
  })
  afterEach(() => {
    // a carry a test left held lets go of the window
    pointer('pointercancel', 0, 0)
    clearToasts()
    resetBookStore()
    document.body.innerHTML = ''
  })

  function setup() {
    const book = stubBook()
    under = book.grid
    const root = { current: book.root }
    const hook = renderHook(() => useSpreadCarry(root, 2, 4))
    return { ...book, hook }
  }

  /** Spread 1's label row pressed 20 px into its paper, 92 down (the label row under the 80 px paper). */
  const press = (
    hook: ReturnType<typeof setup>['hook'],
    index = 1,
    button = 0,
  ) => {
    act(() => {
      hook.result.current.press(
        { clientX: 30, clientY: 168 + 92, pointerId: 1, button },
        index,
      )
    })
  }

  it('a press becomes a carry once moved 4 px: the paper hangs at the grip, its own size', () => {
    const { hook } = setup()
    press(hook)
    pointer('pointermove', 32, 168 + 93)
    expect(hook.result.current.hand).toBe(null)
    pointer('pointermove', 34, 168 + 92)
    expect(hook.result.current.hand).toEqual({
      index: 1,
      x: 34 - 20 - 10,
      y: 168 + 92 - 92 - 20,
      width: 100,
      height: 80,
      gap: null,
      back: null,
    })
    // it follows the pointer
    pointer('pointermove', 60, 300)
    expect(hook.result.current.hand?.x).toBe(60 - 20 - 10)
    expect(hook.result.current.hand?.y).toBe(300 - 92 - 20)
  })

  it('a press while the hovered paper is rising grips it at rest: its transform is not in the grip', () => {
    const { grid, hook } = setup()
    const paper = need(grid.children[3]?.firstElementChild) as HTMLElement
    // spread 1's paper 1.5 px up its hover rise, 0.5 px aside: the box drawn there, the transform that drew it
    place(paper, rect(10 + 0.5, 168 - 1.5, 100, 80))
    paper.style.transform = 'matrix(1, 0, 0, 1, 0.5, -1.5)'
    press(hook)
    pointer('pointermove', 34, 168 + 92)
    expect(hook.result.current.hand).toMatchObject({
      x: 34 - 20 - 10,
      y: 168 + 92 - 92 - 20,
      width: 100,
      height: 80,
    })
  })

  it('over a gap: its line; a drop there moves the spread and the click after it is swallowed', async () => {
    const { hook, grid } = setup()
    press(hook)
    pointer('pointermove', 40, 268)
    pointer('pointermove', lineX(225.5), 20 + 148 + 90)
    expect(hook.result.current.hand?.gap?.at).toBe(3)
    const gap = hook.result.current.hand?.gap
    // the same gap keeps its object
    pointer('pointermove', lineX(225.5) + 1, 20 + 148 + 90)
    expect(hook.result.current.hand?.gap).toBe(gap)
    // another pointer's events are not this carry's
    pointer('pointerup', lineX(225.5), 20 + 148 + 90, 2)
    expect(hook.result.current.hand).not.toBe(null)
    pointer('pointerup', lineX(225.5), 20 + 148 + 90)
    expect(hook.result.current.hand).toBe(null)
    expect(ids()).toEqual(['a', 'c', 'b', 'd'])
    // the click the drop makes is swallowed, once
    const clicked = vi.fn()
    grid.addEventListener('click', clicked)
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    grid.dispatchEvent(click)
    expect(clicked).not.toHaveBeenCalled()
    expect(click.defaultPrevented).toBe(true)
    grid.click()
    expect(clicked).toHaveBeenCalledTimes(1)
    // a drop with no click after it: from the next task on, clicks are the page's again
    press(hook)
    pointer('pointermove', 40, 268)
    pointer('pointerup', lineX(225.5), 20 + 148 + 90)
    expect(ids()).toEqual(['a', 'b', 'c', 'd'])
    await new Promise((done) => setTimeout(done, 0))
    grid.click()
    expect(clicked).toHaveBeenCalledTimes(2)
  })

  it('the same gap keeps its object; another line of the same place is a new one', () => {
    const { hook } = setup()
    press(hook, 2)
    pointer('pointermove', 40, 268)
    // gap 1 after spread 0 (row 0's end), then before spread 1 (row 1's start)
    pointer('pointermove', lineX(343.5), 20 + 40)
    const end = hook.result.current.hand?.gap
    expect(end?.l).toBe(2)
    pointer('pointermove', lineX(343.5) + 1, 20 + 40)
    expect(hook.result.current.hand?.gap).toBe(end)
    pointer('pointermove', lineX(-10.5), 20 + 148 + 40)
    expect(hook.result.current.hand?.gap).toEqual({
      ...end,
      l: null,
      r: 3,
      left: -10.5,
      top: 148,
    })
  })

  it('beside its own place, over a paper or outside the book: no line; a drop there flies back', () => {
    const { hook, grid } = setup()
    press(hook)
    pointer('pointermove', 40, 268)
    // gap 2 is beside spread 1
    pointer('pointermove', lineX(107.5), 20 + 148 + 90)
    expect(hook.result.current.hand?.gap).toBe(null)
    // over a paper
    under = grid.children[5]?.firstElementChild ?? null
    pointer('pointermove', lineX(225.5), 20 + 148 + 90)
    expect(hook.result.current.hand?.gap).toBe(null)
    // outside the whole book
    under = document.body
    pointer('pointermove', lineX(225.5), 20 + 148 + 90)
    expect(hook.result.current.hand?.gap).toBe(null)
    under = null
    pointer('pointerup', lineX(225.5), 20 + 148 + 90)
    expect(hook.result.current.hand?.back).toEqual({
      x: 0,
      y: 148,
      width: 100,
      height: 80,
    })
    expect(ids()).toEqual(['a', 'b', 'c', 'd'])
    act(() => {
      hook.result.current.settled()
    })
    expect(hook.result.current.hand).toBe(null)
  })

  it('Esc puts it back; a key that is not Esc does nothing; Esc after that is not taken', () => {
    const { hook } = setup()
    press(hook)
    pointer('pointermove', 40, 268)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    })
    expect(hook.result.current.hand?.back).toBe(null)
    const esc = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    })
    act(() => {
      window.dispatchEvent(esc)
    })
    expect(esc.defaultPrevented).toBe(true)
    expect(hook.result.current.hand?.back).not.toBe(null)
    // on its way back it is not held: Esc is the page's again, and the pointer moves nothing
    const again = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    })
    act(() => {
      window.dispatchEvent(again)
    })
    expect(again.defaultPrevented).toBe(false)
    const back = hook.result.current.hand
    pointer('pointermove', 200, 200)
    expect(hook.result.current.hand).toBe(back)
    expect(ids()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('a lost pointer puts it back; one never lifted ends quietly', () => {
    const { hook } = setup()
    press(hook)
    pointer('pointercancel', 0, 0)
    expect(hook.result.current.hand).toBe(null)
    pointer('pointermove', 80, 300)
    expect(hook.result.current.hand).toBe(null)
    press(hook)
    pointer('pointermove', 40, 268)
    pointer('pointercancel', 0, 0)
    expect(hook.result.current.hand?.back).not.toBe(null)
  })

  it('a press let go before 4 px is no carry and leaves nothing behind', () => {
    const { hook } = setup()
    press(hook)
    pointer('pointerup', 31, 261)
    pointer('pointermove', 80, 300)
    expect(hook.result.current.hand).toBe(null)
  })

  it('page 1, the last page, another button and a second press lift nothing', () => {
    const { hook } = setup()
    press(hook, 0)
    pointer('pointermove', 80, 300)
    press(hook, 3)
    pointer('pointermove', 90, 300)
    press(hook, 1, 2)
    pointer('pointermove', 100, 300)
    expect(hook.result.current.hand).toBe(null)
    press(hook, 1)
    pointer('pointermove', 40, 268)
    const held = hook.result.current.hand
    press(hook, 2)
    pointer('pointermove', 40, 268)
    expect(hook.result.current.hand?.index).toBe(held?.index)
  })

  it('another pointer does not lift it; the book gone before the lift ends the press', () => {
    const { hook, grid } = setup()
    press(hook)
    pointer('pointermove', 80, 300, 2)
    expect(hook.result.current.hand).toBe(null)
    grid.remove()
    pointer('pointermove', 80, 300)
    expect(hook.result.current.hand).toBe(null)
    // no root at all: nothing to press
    const lone = renderHook(() => useSpreadCarry({ current: null }, 2, 4))
    act(() => {
      lone.result.current.press(
        { clientX: 30, clientY: 260, pointerId: 1, button: 0 },
        1,
      )
    })
    pointer('pointermove', 80, 300)
    expect(lone.result.current.hand).toBe(null)
  })

  it('without the whole book nothing lifts; its wrap gone mid-carry, a drop just ends', () => {
    const lone = renderHook(() =>
      useSpreadCarry({ current: document.createElement('div') }, 2, 4),
    )
    act(() => {
      lone.result.current.press(
        { clientX: 30, clientY: 260, pointerId: 1, button: 0 },
        1,
      )
    })
    pointer('pointermove', 80, 300)
    expect(lone.result.current.hand).toBe(null)
    const { hook, grid } = setup()
    press(hook)
    pointer('pointermove', 40, 268)
    expect(hook.result.current.hand).not.toBe(null)
    grid.remove()
    pointer('pointermove', 60, 268)
    expect(hook.result.current.hand?.x).toBe(40 - 20 - 10)
    pointer('pointerup', 60, 268)
    expect(hook.result.current.hand).toBe(null)
  })
})
