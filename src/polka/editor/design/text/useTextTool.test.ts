import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import {
  getEditorTool,
  resetEditorToolForTests,
  setEditorTool,
} from '../../../../editor/editorToolStore'
import {
  getFrameSelection,
  resetFrameSelection,
} from '../../../../editor/frameSelection'
import { open, resetView } from '../../state/view'
import { choose } from '../select/usePress'
import { getTyping, stopTyping, typeIn } from '../state/typing'
import {
  caretFor,
  doubleClickForTyping,
  DRAG_PX,
  enterKeys,
  leaveTyping,
  makeTextFrame,
  pressForTyping,
  startTyping,
  textBoxOf,
  textToolRect,
  useTextTool,
} from './useTextTool'

/** Spread s1 (560 × 210 mm) drawn 1120 px wide from the window's corner: 2 px a millimetre. */
const PAPER = new DOMRect(0, 0, 1120, 420)

const textFrame = (id: string, words: string, locked = false) =>
  makeFrame({
    id,
    kind: 'text',
    locked,
    rect: { x: 10, y: 10, width: 60, height: 14 },
    content: { type: 'static', text: words },
  })

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        // the first and the last spread are single pages: s1, between them, is two
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({
          id: 's1',
          frames: [
            textFrame('t', 'Hello'),
            textFrame('l', 'Locked', true),
            makeFrame({
              id: 'p',
              rect: { x: 100, y: 10, width: 50, height: 50 },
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
  document.body.innerHTML = `
    <div class="pk-design-table">
      <div class="pk-table-view">
        <div class="pk-design-paper"></div>
        <div data-frame="t"><i data-word></i></div>
        <div data-frame="p"></div>
        <div data-frame="l"></div>
        <div data-hit="nw"></div>
        <button class="spread-frame" data-frame-id="t"><div class="spread-frame-body"></div></button>
      </div>
      <div class="bar"></div>
    </div>`
  const paper = el('.pk-design-paper')
  paper.getBoundingClientRect = () => PAPER
})

afterEach(() => {
  stopTyping()
  resetFrameSelection()
  resetView()
  resetEditorToolForTests()
  resetBookStore()
  document.body.innerHTML = ''
})

function el(sel: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(sel)
  if (found === null) throw new Error(`no ${sel}`)
  return found
}

const table = () => el('.pk-design-table')
const frames = () =>
  getBookStoreSnapshot().book.spreads[1]?.frames.map((f) => f.id) ?? []
const press = (target: Element, x = 0, y = 0, button = 0) => {
  const e = new MouseEvent('pointerdown', {
    clientX: x,
    clientY: y,
    button,
    bubbles: true,
  })
  Object.defineProperty(e, 'target', { value: target })
  return e as PointerEvent
}
const release = (x: number, y: number) => {
  window.dispatchEvent(
    new MouseEvent('pointerup', { clientX: x, clientY: y, bubbles: true }),
  )
}

describe('startTyping / leaveTyping', () => {
  it('puts the caret in a text frame (clamped to its words), picks it alone, a new key each stay', () => {
    expect(startTyping('s1', 't', 99)).toBe(true)
    const first = getTyping()
    expect(first).toMatchObject({ frameId: 't', at: 5, from: 5 })
    expect(getFrameSelection()).toEqual({ spreadId: 's1', frameIds: ['t'] })
    expect(startTyping('s1', 't', -3)).toBe(true)
    expect(getTyping()).toMatchObject({ at: 0, from: 0 })
    expect(getTyping()?.key).not.toBe(first?.key)
    leaveTyping()
    expect(getTyping()).toBeNull()
    expect(getFrameSelection()).toEqual({ spreadId: 's1', frameIds: ['t'] })
    leaveTyping()
    expect(getTyping()).toBeNull()
  })

  it('a locked text frame, a photo frame or a frame not there takes no caret', () => {
    expect(startTyping('s1', 'l', 0)).toBe(false)
    expect(startTyping('s1', 'p', 0)).toBe(false)
    expect(startTyping('s1', 'x', 0)).toBe(false)
    expect(startTyping('s9', 't', 0)).toBe(false)
    expect(getTyping()).toBeNull()
  })
})

describe('textToolRect', () => {
  const mm = { w: 560, h: 210 }
  it('a drag makes its box, whichever way it went', () => {
    expect(
      textToolRect({ x: 0.5, y: 0.5 }, { x: 0.25, y: 0.25 }, mm, true),
    ).toEqual({ x: 140, y: 52.5, width: 140, height: 52.5 })
  })

  it('a click, or a drag under the least text frame, makes the 60 × 14 mm box at the point', () => {
    const click = { x: 18, y: 18, width: 60, height: 14 }
    const at = { x: 18 / 560, y: 18 / 210 }
    const near = (r: { x: number; y: number; width: number; height: number }) =>
      [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 1000) / 1000)
    expect(near(textToolRect(at, { x: 0.5, y: 0.5 }, mm, false))).toEqual(
      near(click),
    )
    // 9.5 mm wide: under the 10 mm least
    expect(
      near(textToolRect(at, { x: at.x + 9.5 / 560, y: at.y + 0.5 }, mm, true)),
    ).toEqual(near(click))
    // 4 mm high: under the 4.5 mm least
    expect(
      near(textToolRect(at, { x: at.x + 0.5, y: at.y + 4 / 210 }, mm, true)),
    ).toEqual(near(click))
    // exactly the least: a frame of the drag
    expect(
      near(
        textToolRect(at, { x: at.x + 10 / 560, y: at.y + 4.5 / 210 }, mm, true),
      ),
    ).toEqual(near({ x: 18, y: 18, width: 10, height: 4.5 }))
  })
})

describe('makeTextFrame', () => {
  it('adds a text frame, types in it at once and gives the bar Select', () => {
    setEditorTool('text')
    expect(makeTextFrame('s1', { x: 200, y: 20, width: 60, height: 14 })).toBe(
      true,
    )
    const made = frames().filter((id) => !['t', 'l', 'p'].includes(id))
    expect(made).toHaveLength(1)
    // the kit's Text tool frame is Body (M286)
    expect(getBookStoreSnapshot().book.spreads[1]?.frames.at(-1)?.styleId).toBe(
      'body',
    )
    expect(getTyping()).toMatchObject({ frameId: made[0], at: 0 })
    expect(getEditorTool()).toBe('select')
    expect(makeTextFrame('s1', { x: 200, y: 60, width: 60, height: 14 })).toBe(
      true,
    )
    expect(new Set(frames()).size).toBe(5)
  })
})

describe('the table’s presses', () => {
  it('while typing: a handle keeps it (sizing), the frame’s words keep it (their picks are `usePicks`’), elsewhere it ends', () => {
    startTyping('s1', 't', 5)
    pressForTyping('s1', table(), press(el('[data-hit]')))
    expect(getTyping()).toMatchObject({ at: 5 })
    typeIn({ ...(getTyping() ?? { frameId: 't', key: 'k' }), at: 2, from: 1 })
    pressForTyping('s1', table(), press(el('[data-word]'), 30, 30))
    expect(getTyping()).toMatchObject({ frameId: 't', at: 2, from: 1 })
    pressForTyping('s1', table(), press(el('[data-word]'), 30, 30, 2))
    expect(getTyping()).not.toBeNull()
    pressForTyping('s1', table(), press(el('[data-frame="p"]')))
    expect(getTyping()).toBeNull()
  })

  it('a press with no target leaves typing as it is', () => {
    startTyping('s1', 't', 5)
    const e = new MouseEvent('pointerdown', { button: 0 }) as PointerEvent
    pressForTyping('s1', table(), e)
    expect(getTyping()).toMatchObject({ frameId: 't', at: 5 })
  })

  it('the Text tool: a click on the paper makes the click box on release; a drag past 3 px its box', () => {
    setEditorTool('text')
    const paper = el('.pk-design-paper')
    pressForTyping('s1', table(), press(paper, 36, 36))
    expect(frames()).toHaveLength(3)
    release(36 + DRAG_PX, 36)
    const clicked = getBookStoreSnapshot().book.spreads[1]?.frames.at(-1)
    expect(clicked?.rect).toEqual({ x: 18, y: 18, width: 60, height: 14 })
    expect(clicked?.styleId).toBe('body')
    expect(getTyping()?.frameId).toBe(clicked?.id)
    expect(getEditorTool()).toBe('select')

    setEditorTool('text')
    pressForTyping('s1', table(), press(paper, 400, 200))
    release(400 + 160, 200 + 64)
    const drawn = getBookStoreSnapshot().book.spreads[1]?.frames.at(-1)
    expect(drawn?.rect).toEqual({ x: 200, y: 100, width: 80, height: 32 })
    expect(drawn?.styleId).toBe('body')
  })

  it('the Text tool makes nothing off the paper, off the view, with another button, or when the press is let go by a cancel', () => {
    setEditorTool('text')
    pressForTyping('s1', table(), press(el('.pk-design-paper'), 1200, 36))
    release(1200, 36)
    pressForTyping('s1', table(), press(el('.bar'), 36, 36))
    release(36, 36)
    pressForTyping('s1', table(), press(el('.pk-design-paper'), 36, 36, 2))
    release(36, 36)
    pressForTyping('s1', table(), press(el('.pk-design-paper'), 36, 36))
    window.dispatchEvent(new MouseEvent('pointercancel'))
    release(36, 36)
    expect(frames()).toHaveLength(3)
    expect(getEditorTool()).toBe('text')
  })

  it('the Text tool takes a press on the paper’s very edges, not a pixel past them', () => {
    const paper = el('.pk-design-paper')
    const tryAt = (x: number, y: number) => {
      setEditorTool('text')
      pressForTyping('s1', table(), press(paper, x, y))
      release(x, y)
      stopTyping()
    }
    for (const [x, y] of [
      [-1, 10],
      [1121, 10],
      [10, -1],
      [10, 421],
    ] as const)
      tryAt(x, y)
    expect(frames()).toHaveLength(3)
    tryAt(0, 0)
    tryAt(1120, 420)
    expect(frames()).toHaveLength(5)
  })

  it('the Text tool reads the press against the paper where it stands; a move under 3 px is a click however big the paper’s millimetres', () => {
    // 10 mm a pixel, the paper's corner at (100, 50)
    el('.pk-design-paper').getBoundingClientRect = () =>
      new DOMRect(100, 50, 56, 21)
    setEditorTool('text')
    pressForTyping('s1', table(), press(el('.pk-design-paper'), 110, 60))
    release(112, 62)
    const made = getBookStoreSnapshot().book.spreads[1]?.frames.at(-1)
    expect(made?.rect).toEqual({ x: 100, y: 100, width: 60, height: 14 })
    // let go once: a second release makes nothing
    release(112, 62)
    expect(frames()).toHaveLength(4)
  })

  it('the Text tool makes nothing with no paper drawn or no spread painted', () => {
    setEditorTool('text')
    pressForTyping('nope', table(), press(el('.pk-design-paper'), 36, 36))
    release(36, 36)
    el('.pk-design-paper').remove()
    pressForTyping('s1', table(), press(el('[data-frame="p"]'), 36, 36))
    release(36, 36)
    expect(frames()).toHaveLength(3)
    expect(getEditorTool()).toBe('text')
  })

  it('the Select tool on the paper makes no frame', () => {
    pressForTyping('s1', table(), press(el('.pk-design-paper'), 36, 36))
    release(36, 36)
    expect(frames()).toHaveLength(3)
  })

  it('a double click on a text frame puts the caret in; not on the frame typed in, another tool, a photo or nothing', () => {
    const dbl = (target: Element) => {
      const e = new MouseEvent('dblclick', { clientX: 30, clientY: 30 })
      Object.defineProperty(e, 'target', { value: target })
      doubleClickForTyping('s1', table(), e)
    }
    setEditorTool('frame')
    dbl(el('[data-frame="t"]'))
    expect(getTyping()).toBeNull()
    setEditorTool('hand')
    dbl(el('[data-frame="t"]'))
    expect(getTyping()).toMatchObject({ frameId: 't', at: 5 })
    const key = getTyping()?.key
    setEditorTool('select')
    dbl(el('[data-frame="t"]'))
    expect(getTyping()?.key).toBe(key)
    stopTyping()
    dbl(el('[data-frame="p"]'))
    dbl(el('.pk-design-paper'))
    dbl(el('.bar'))
    dbl(el('[data-hit]'))
    expect(getTyping()).toBeNull()
  })
})

describe('caretFor / textBoxOf', () => {
  it('reads the engine’s box of the frame; none drawn or no frame: the words’ end, 0', () => {
    expect(textBoxOf(document, 't')).toBe(el('.spread-frame-body'))
    expect(textBoxOf(document, 'p')).toBeNull()
    expect(caretFor(document, 's1', 't', 0, 0)).toBe(5)
    el('.spread-frame').remove()
    expect(caretFor(document, 's1', 't', 0, 0)).toBe(5)
    expect(caretFor(document, 's1', 'p', 0, 0)).toBe(0)
  })
})

describe('enterKeys', () => {
  const run = () =>
    enterKeys('s1')[0]?.run(new KeyboardEvent('keydown', { key: 'Enter' }))

  it('Enter on the one picked text frame: the caret at its words’ end', () => {
    expect(enterKeys('s1')[0]?.chords).toEqual([{ key: 'enter' }])
    expect(run()).toBe(false)
    choose('s1', ['t', 'p'])
    expect(run()).toBe(false)
    choose('s1', ['l'])
    expect(run()).toBe(false)
    choose('s1', ['t'])
    expect(run()).toBe(true)
    expect(getTyping()).toMatchObject({ frameId: 't', at: 5 })
    // typed in already: Enter is the field's
    expect(run()).toBe(false)
  })
})

describe('useTextTool', () => {
  it('listens on the table while mounted: presses, the words’ mouse press, double clicks', () => {
    const { unmount } = renderHook(() => {
      useTextTool('s1', table)
    })
    const word = el('[data-word]')
    word.dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true, clientX: 1, clientY: 1 }),
    )
    expect(getTyping()?.frameId).toBe('t')
    const down = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    })
    word.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    const elsewhere = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    })
    el('[data-frame="p"]').dispatchEvent(elsewhere)
    expect(elsewhere.defaultPrevented).toBe(false)
    el('[data-frame="p"]').dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true }),
    )
    expect(getTyping()).toBeNull()
    const idle = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    })
    word.dispatchEvent(idle)
    expect(idle.defaultPrevented).toBe(false)
    unmount()
    word.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    expect(getTyping()).toBeNull()
  })

  it('takes the press before the kit table’s own (which may stop it); gone, it takes none', () => {
    const { unmount } = renderHook(() => {
      useTextTool('s1', table)
    })
    const p = el('[data-frame="p"]')
    const stop = (e: Event) => {
      e.stopPropagation()
    }
    p.addEventListener('pointerdown', stop)
    p.addEventListener('mousedown', stop)
    startTyping('s1', 't', 5)
    p.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    expect(getTyping()).toBeNull()
    startTyping('s1', 't', 5)
    const word = el('[data-word]')
    word.addEventListener('mousedown', stop)
    const down = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    })
    word.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    unmount()
    p.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    expect(getTyping()?.frameId).toBe('t')
    const after = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    })
    word.dispatchEvent(after)
    expect(after.defaultPrevented).toBe(false)
  })

  it('hangs on the picks (a Shift click on the words) and sizing while typing (a held handle swallows keys)', () => {
    renderHook(() => {
      useTextTool('s1', table)
    })
    startTyping('s1', 't', 0)
    typeIn({ ...(getTyping() ?? { frameId: 't', key: 'k' }), at: 2, from: 1 })
    el('[data-word]').dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, shiftKey: true }),
    )
    // no lines drawn here: the caret goes to the words' end, the pick kept from where it began
    expect(getTyping()).toMatchObject({ at: 5, from: 1 })
    el('[data-hit]').dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true }),
    )
    const k = new KeyboardEvent('keydown', {
      key: 'a',
      bubbles: true,
      cancelable: true,
    })
    el('.bar').dispatchEvent(k)
    expect(k.defaultPrevented).toBe(true)
    window.dispatchEvent(new PointerEvent('pointerup'))
  })

  it('a new spread is listened for anew', () => {
    const { rerender } = renderHook(
      ({ spreadId }) => {
        useTextTool(spreadId, table)
      },
      { initialProps: { spreadId: 's1' } },
    )
    rerender({ spreadId: 's2' })
    el('[data-word]').dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true }),
    )
    // frame t is not on s2
    expect(getTyping()).toBeNull()
  })

  it('with no table yet nothing listens', () => {
    renderHook(() => {
      useTextTool('s1', () => null)
    })
    el('[data-word]').dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true }),
    )
    expect(getTyping()).toBeNull()
  })
})
