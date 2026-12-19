import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../editor/bookStore'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import { partChar } from '../../../kitDesign'
import { open, resetView } from '../../state/view'
import { getTyping, stopTyping, typeIn } from '../state/typing'
import { putOf } from './textModel'
import {
  copyPick,
  isLive,
  pasteParts,
  pickedText,
  pickPress,
  readUpright,
  usePicks,
} from './usePicks'
import { startTyping } from './useTextTool'

/* The engine's words laid out as a monospace page: each character 10 px wide, each line 20 px high, from the
   window's corner (happy-dom lays nothing out). */
const CH = 10
const LINE = 20

const BODY = 'Hello world\nAgain it’s'

function rectOf(node: Text, i: number): DOMRect {
  const before = node.data.slice(0, i)
  const line = before.split('\n').length - 1
  const col = i - (before.lastIndexOf('\n') + 1)
  const ch = node.data.charAt(i)
  return new DOMRect(col * CH, line * LINE, ch === '\n' ? 0 : CH, LINE)
}

beforeEach(() => {
  vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (
    this: Range,
  ) {
    const node = this.startContainer
    const list = node instanceof Text ? [rectOf(node, this.startOffset)] : []
    return list as unknown as DOMRectList
  })
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({
              id: 't',
              kind: 'text',
              styleId: 'body',
              rect: { x: 10, y: 10, width: 60, height: 30 },
              content: { type: 'static', text: BODY },
            }),
            makeFrame({
              id: 'h',
              kind: 'text',
              styleId: 'title',
              rotationDeg: 90,
              rect: { x: 100, y: 10, width: 60, height: 30 },
              content: { type: 'static', text: BODY },
            }),
            makeFrame({
              id: 'd',
              kind: 'text',
              rect: { x: 10, y: 100, width: 60, height: 30 },
              content: { type: 'template', template: '{date} x' },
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
  const words = (id: string) =>
    `<div data-frame="${id}"><button class="spread-frame" data-frame-id="${id}"><div class="spread-frame-body"><div class="spread-frame-text"></div></div></button></div>`
  document.body.innerHTML = `
    <div class="pk-design-table"><div class="pk-table-view">
      ${words('t')}${words('h')}<div data-frame="p"></div>
    </div></div>`
  // the kit draws a frame's handles inside it
  el('[data-frame="t"]').insertAdjacentHTML(
    'beforeend',
    '<i data-hit="nw"></i>',
  )
  for (const id of ['t', 'h']) {
    const text = el(`[data-frame-id="${id}"] .spread-frame-text`)
    text.textContent = BODY
    text.getBoundingClientRect = () => new DOMRect(0, 0, 600, 2 * LINE)
    const body = el(`[data-frame-id="${id}"] .spread-frame-body`)
    body.getBoundingClientRect = () => new DOMRect(0, 0, 600, 200)
  }
  el('[data-frame-id="h"]').getBoundingClientRect = () =>
    new DOMRect(0, 0, 100, 100)
})

afterEach(() => {
  vi.restoreAllMocks()
  stopTyping()
  resetFrameSelection()
  resetView()
  resetBookStore()
  document.body.innerHTML = ''
})

function el(sel: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(sel)
  if (found === null) throw new Error(`no ${sel}`)
  return found
}

const table = () => el('.pk-design-table')
const on = () => el('[data-frame-id="t"] .spread-frame-text')

/** The client point of the gap before column `col` of line `line`, in its line's middle. */
const gap = (col: number, line = 0) => ({
  x: col * CH + 1,
  y: line * LINE + LINE / 2,
})

function pointer(
  type: string,
  target: EventTarget,
  p: { x: number; y: number },
  init: { shiftKey?: boolean; button?: number } = {},
) {
  const e = new PointerEvent(type, {
    clientX: p.x,
    clientY: p.y,
    bubbles: true,
    button: init.button ?? 0,
    shiftKey: init.shiftKey ?? false,
  })
  target.dispatchEvent(e)
}

function mouse(
  target: EventTarget,
  p: { x: number; y: number },
  detail: number,
  button = 0,
) {
  target.dispatchEvent(
    new MouseEvent('mousedown', {
      clientX: p.x,
      clientY: p.y,
      bubbles: true,
      detail,
      button,
    }),
  )
}

/** The stay typed in now (a thrown error when none). */
function now() {
  const t = getTyping()
  if (t === null) throw new Error('not typing')
  return t
}

const picked = () => {
  const t = getTyping()
  return t === null ? null : { at: t.at, from: t.from }
}

describe('usePicks (presses on the words typed in)', () => {
  it('a click puts the caret at the nearest gap; a drag picks from there to the pointer until let go', () => {
    renderHook(() => {
      usePicks('s1', table)
    })
    startTyping('s1', 't', 0)
    pointer('pointerdown', on(), gap(3))
    expect(picked()).toEqual({ at: 3, from: 3 })
    // onto `Again it’s`: the gap before its eighth letter
    pointer('pointermove', window, gap(7, 1))
    expect(picked()).toEqual({ at: 19, from: 3 })
    pointer('pointerup', window, gap(7, 1))
    pointer('pointermove', window, gap(1))
    expect(picked()).toEqual({ at: 19, from: 3 })
    // a pointer lost lets go too
    pointer('pointerdown', on(), gap(2))
    pointer('pointercancel', window, gap(2))
    pointer('pointermove', window, gap(5))
    expect(picked()).toEqual({ at: 2, from: 2 })
  })

  it('takes the press before the kit table’s own (which may stop it)', () => {
    renderHook(() => {
      usePicks('s1', table)
    })
    startTyping('s1', 't', 0)
    const stop = (e: Event) => {
      e.stopPropagation()
    }
    on().addEventListener('pointerdown', stop)
    on().addEventListener('mousedown', stop)
    const w = { x: 6.5 * CH, y: LINE / 2 }
    pointer('pointerdown', on(), w)
    mouse(on(), w, 2)
    expect(picked()).toEqual({ at: 11, from: 6 })
  })

  it('a new spread is listened for anew', () => {
    const { rerender } = renderHook(
      ({ spreadId }) => {
        usePicks(spreadId, table)
      },
      { initialProps: { spreadId: 's0' } },
    )
    rerender({ spreadId: 's1' })
    startTyping('s1', 't', 0)
    pointer('pointerdown', on(), gap(4))
    expect(picked()).toEqual({ at: 4, from: 4 })
  })

  it('a drag above the lines picks to the text’s start; a stay ended meanwhile takes nothing', () => {
    renderHook(() => {
      usePicks('s1', table)
    })
    startTyping('s1', 't', 0)
    pointer('pointerdown', on(), gap(5))
    pointer('pointermove', window, { x: 50, y: -5 })
    expect(picked()).toEqual({ at: 0, from: 5 })
    const key = getTyping()?.key
    stopTyping()
    typeIn({ frameId: 't', at: 1, from: 1, key: `${String(key)}-other` })
    pointer('pointermove', window, gap(2))
    expect(picked()).toEqual({ at: 1, from: 1 })
  })

  it('Shift click: the pick runs from where it began to the gap clicked', () => {
    renderHook(() => {
      usePicks('s1', table)
    })
    startTyping('s1', 't', 0)
    typeIn({ ...now(), at: 4, from: 2 })
    pointer('pointerdown', on(), gap(3, 1), { shiftKey: true })
    expect(picked()).toEqual({ at: 15, from: 2 })
  })

  it('a double click picks the word under it (an apostrophe inside it); on a space the caret stays at the gap', () => {
    renderHook(() => {
      usePicks('s1', table)
    })
    startTyping('s1', 't', 0)
    const w = { x: 6.5 * CH, y: LINE / 2 }
    pointer('pointerdown', on(), w)
    mouse(table(), w, 2)
    expect(picked()).toEqual({ at: 11, from: 6 })
    // a move after a double click's press changes nothing
    pointer('pointermove', window, gap(1, 1))
    expect(picked()).toEqual({ at: 11, from: 6 })
    const its = { x: 7.5 * CH, y: LINE * 1.5 }
    pointer('pointerdown', on(), its)
    mouse(table(), its, 2)
    expect(picked()).toEqual({ at: 22, from: 18 })
    // the double click's own point counts (its press may have been a hair off)
    const space = { x: 5.4 * CH, y: LINE / 2 }
    pointer('pointerdown', on(), gap(1))
    mouse(table(), space, 2)
    expect(picked()).toEqual({ at: 5, from: 5 })
    // past a line's end: the caret at that line's end
    const past = { x: 30 * CH, y: LINE / 2 }
    pointer('pointerdown', on(), past)
    mouse(table(), past, 2)
    expect(picked()).toEqual({ at: 11, from: 11 })
  })

  it('a triple click picks the paragraph, between two Enters', () => {
    renderHook(() => {
      usePicks('s1', table)
    })
    startTyping('s1', 't', 0)
    const p = { x: 3.5 * CH, y: LINE * 1.5 }
    pointer('pointerdown', on(), p)
    mouse(table(), p, 3)
    expect(picked()).toEqual({ at: BODY.length, from: 12 })
  })

  it('a Title’s triple click picks all of its text (a turned frame read upright)', () => {
    renderHook(() => {
      usePicks('s1', table)
    })
    startTyping('s1', 'h', 0)
    const words = el('[data-frame-id="h"] .spread-frame-text')
    pointer('pointerdown', words, { x: 15, y: 15 })
    mouse(table(), { x: 15, y: 15 }, 3)
    expect(picked()).toEqual({ at: BODY.length, from: 0 })
  })

  it('takes no press: off the words typed in, on a handle, another button; a mouse press after one of those', () => {
    renderHook(() => {
      usePicks('s1', table)
    })
    pointer('pointerdown', on(), gap(3))
    expect(getTyping()).toBeNull()
    startTyping('s1', 't', 1)
    // a double click's mouse press with no press on the words before it (nor the one made with nothing typed in)
    mouse(table(), gap(6), 2)
    expect(picked()).toEqual({ at: 1, from: 1 })
    pointer('pointerdown', el('[data-frame="p"]'), gap(6))
    expect(picked()).toEqual({ at: 1, from: 1 })
    mouse(table(), gap(6), 2)
    expect(picked()).toEqual({ at: 1, from: 1 })
    pointer('pointerdown', el('[data-hit]'), gap(6))
    expect(picked()).toEqual({ at: 1, from: 1 })
    pointer('pointerdown', on(), gap(6), { button: 2 })
    expect(picked()).toEqual({ at: 1, from: 1 })
    mouse(table(), gap(6), 2, 2)
    expect(picked()).toEqual({ at: 1, from: 1 })
    pointer('pointerdown', on(), gap(3))
    mouse(table(), gap(6), 1)
    mouse(table(), gap(6), 2, 1)
    expect(picked()).toEqual({ at: 3, from: 3 })
  })

  it('lets go of its listeners and the drag when unmounted', () => {
    const { unmount } = renderHook(() => {
      usePicks('s1', table)
    })
    startTyping('s1', 't', 0)
    pointer('pointerdown', on(), gap(2))
    unmount()
    pointer('pointermove', window, gap(4))
    pointer('pointerdown', on(), gap(6))
    expect(picked()).toEqual({ at: 2, from: 2 })
  })
})

describe('pickPress', () => {
  it('does nothing with nothing typed in or the words not drawn', () => {
    pickPress(table(), 's1', 5, 5, { count: 1, shift: false })
    expect(getTyping()).toBeNull()
    typeIn({ frameId: 'd', at: 1, from: 1, key: 'k' })
    pickPress(table(), 's1', 5, 5, { count: 2, shift: false })
    expect(picked()).toEqual({ at: 1, from: 1 })
    typeIn({ frameId: 'gone', at: 1, from: 1, key: 'k' })
    pickPress(table(), 's1', 5, 5, { count: 3, shift: false })
    expect(picked()).toEqual({ at: 1, from: 1 })
    // drawn, yet not in the book
    el('.pk-table-view').insertAdjacentHTML(
      'beforeend',
      '<button class="spread-frame" data-frame-id="gone"><div class="spread-frame-body"></div></button>',
    )
    pickPress(table(), 's1', 5, 5, { count: 1, shift: false })
    expect(picked()).toEqual({ at: 1, from: 1 })
  })
})

describe('readUpright', () => {
  it('reads an upright frame where the pointer is, its look left alone; a box out of a frame likewise', () => {
    const frame = el('[data-frame-id="t"]')
    frame.style.transform = 'translate(1px)'
    const box = el('[data-frame-id="t"] .spread-frame-body')
    expect(
      readUpright(box, 0, 3, 4, (x, y) => [x, y, frame.style.transform]),
    ).toEqual([3, 4, 'translate(1px)'])
    const loose = document.createElement('div')
    expect(readUpright(loose, 30, 3, 4, (x, y) => [x, y])).toEqual([3, 4])
  })

  it('turns any angle back: a point off both axes of the middle', () => {
    const box = el('[data-frame-id="h"] .spread-frame-body')
    // the middle (50, 50); the point 30 right, 20 down; turned back by 30°
    const [x, y] = readUpright(box, 30, 80, 70, (px, py) => [px, py])
    expect(x).toBeCloseTo(50 + 30 * Math.cos(Math.PI / 6) + 20 * 0.5, 6)
    expect(y).toBeCloseTo(50 - 30 * 0.5 + 20 * Math.cos(Math.PI / 6), 6)
  })

  it('turns the pointer back about the frame’s middle and reads with the frame’s turn off', () => {
    const frame = el('[data-frame-id="h"]')
    frame.style.transform = 'rotate(90deg)'
    const box = el('[data-frame-id="h"] .spread-frame-body')
    const read = readUpright(box, 90, 50, 0, (x, y) => ({
      x: Math.round(x),
      y: Math.round(y),
      during: frame.style.transform,
    }))
    expect(read).toEqual({ x: 0, y: 50, during: 'none' })
    expect(frame.style.transform).toBe('rotate(90deg)')
    expect(
      readUpright(box, -90, 50, 0, (x, y) => [Math.round(x), Math.round(y)]),
    ).toEqual([100, 50])
  })

  it('gives the frame its turn back when the reading throws', () => {
    const frame = el('[data-frame-id="h"]')
    frame.style.transform = 'rotate(5deg)'
    const box = el('[data-frame-id="h"] .spread-frame-body')
    expect(() =>
      readUpright(box, 5, 0, 0, () => {
        throw new Error('read')
      }),
    ).toThrow('read')
    expect(frame.style.transform).toBe('rotate(5deg)')
  })
})

/** A clipboard event over a fake clipboard holding `said`. */
function clip(said = '') {
  const data = new Map<string, string>([['text/plain', said]])
  const e = {
    clipboardData: {
      setData: (type: string, v: string) => {
        data.set(type, v)
      },
      getData: (type: string) => data.get(type) ?? '',
    },
    preventDefault: vi.fn(),
  }
  return {
    e: e as unknown as ClipboardEvent,
    data,
    prevented: e.preventDefault,
  }
}

function fieldOf(value: string, start: number, end: number) {
  const field = document.createElement('textarea')
  document.body.append(field)
  field.value = value
  field.setSelectionRange(start, end)
  const inputs = vi.fn()
  field.addEventListener('input', inputs)
  return { field, inputs }
}

describe('the clipboard (copy, cut, paste in the field)', () => {
  const DATE = partChar('Date')
  const TITLE = partChar('Title')

  it('copies the pick with a live part as its tag, the field kept', () => {
    const { field, inputs } = fieldOf(`${DATE} x y`, 0, 3)
    expect(pickedText(field, [])).toBe('{date} x')
    const c = clip()
    copyPick(field, c.e, false, [])
    expect(c.data.get('text/plain')).toBe('{date} x')
    expect(c.prevented).toHaveBeenCalledOnce()
    expect(field.value).toBe(`${DATE} x y`)
    expect(inputs).not.toHaveBeenCalled()
  })

  it('copies each `Title` chip picked as its own tag of the field’s (M349)', () => {
    const { field } = fieldOf(`${TITLE} a ${TITLE} b`, 2, 5)
    const tags = ['{bookTitle}', '{title}'] as const
    expect(pickedText(field, tags)).toBe('a {title}')
    field.setSelectionRange(0, 1)
    expect(pickedText(field, tags)).toBe('{bookTitle}')
  })

  it('cuts: the pick goes to the clipboard and out of the field, its input lands it', () => {
    const { field, inputs } = fieldOf(`a ${DATE} b`, 2, 5)
    const c = clip()
    copyPick(field, c.e, true, [])
    expect(c.data.get('text/plain')).toBe('{date} b')
    expect(field.value).toBe('a ')
    expect(field.selectionStart).toBe(2)
    expect(inputs).toHaveBeenCalledOnce()
  })

  it('cuts by the browser’s own delete when it has one, so the field’s undo holds the cut (M357)', () => {
    const { field, inputs } = fieldOf(`a ${DATE} b`, 2, 5)
    const execCommand = vi.fn(() => true)
    Object.defineProperty(document, 'execCommand', {
      value: execCommand,
      configurable: true,
    })
    try {
      const c = clip()
      copyPick(field, c.e, true, [])
      expect(c.data.get('text/plain')).toBe('{date} b')
      expect(execCommand).toHaveBeenCalledExactlyOnceWith('delete')
      // the browser's delete takes the pick out and says its input; nothing is written beside it
      expect(field.value).toBe(`a ${DATE} b`)
      expect(inputs).not.toHaveBeenCalled()
      // a browser that refuses the delete: the pick goes out all the same
      execCommand.mockReturnValue(false)
      copyPick(field, clip().e, true, [])
      expect(field.value).toBe('a ')
      expect(inputs).toHaveBeenCalledOnce()
    } finally {
      Reflect.deleteProperty(document, 'execCommand')
    }
  })

  it('with nothing picked or no clipboard, copy and cut are the browser’s own', () => {
    const { field, inputs } = fieldOf('abc', 1, 1)
    const c = clip('old')
    copyPick(field, c.e, true, [])
    expect(c.data.get('text/plain')).toBe('old')
    expect(c.prevented).not.toHaveBeenCalled()
    field.setSelectionRange(0, 2)
    const none = { clipboardData: null, preventDefault: vi.fn() }
    copyPick(field, none as unknown as ClipboardEvent, true, [])
    expect(none.preventDefault).not.toHaveBeenCalled()
    expect(field.value).toBe('abc')
    expect(inputs).not.toHaveBeenCalled()
  })

  it('in a live frame a pasted tag lands as its part in place of the pick; other words are the browser’s paste', () => {
    const { field, inputs } = fieldOf('ab cd', 1, 4)
    const c = clip('{date}!')
    pasteParts(field, c.e, true)
    expect(field.value).toBe(`a${DATE}!d`)
    expect(inputs).toHaveBeenCalledOnce()
    const plain = clip('{nope} words')
    pasteParts(field, plain.e, true)
    expect(plain.prevented).not.toHaveBeenCalled()
    const none = { clipboardData: null, preventDefault: vi.fn() }
    pasteParts(field, none as unknown as ClipboardEvent, true)
    expect(none.preventDefault).not.toHaveBeenCalled()
    expect(field.value).toBe(`a${DATE}!d`)
  })

  it('pastes parts by the browser’s own insert when it has one, so the field’s undo holds the paste (M358)', () => {
    const { field, inputs } = fieldOf('ab cd', 1, 4)
    const heard: unknown[] = []
    const execCommand = vi.fn(() => {
      // the browser's insert says its input meanwhile: what it put in, as `putIn`'s does
      heard.push(putOf(new Event('input')))
      return true
    })
    Object.defineProperty(document, 'execCommand', {
      value: execCommand,
      configurable: true,
    })
    const select = vi.spyOn(field, 'setSelectionRange')
    try {
      const c = clip('{title}!')
      pasteParts(field, c.e, true)
      expect(c.prevented).toHaveBeenCalledOnce()
      // the pick set again first: the browser's open typing (a cut before it) ends, the paste is its own step
      expect(select).toHaveBeenCalledExactlyOnceWith(
        1,
        4,
        field.selectionDirection,
      )
      expect(select.mock.invocationCallOrder[0]).toBeLessThan(
        execCommand.mock.invocationCallOrder[0] ?? 0,
      )
      expect(execCommand).toHaveBeenCalledExactlyOnceWith(
        'insertText',
        false,
        `${TITLE}!`,
      )
      expect(heard).toEqual([{ titles: ['{title}'], from: 1, to: 3 }])
      // nothing is written beside it; an input after it is the browser's own again
      expect(field.value).toBe('ab cd')
      expect(inputs).not.toHaveBeenCalled()
      expect(putOf(new Event('input'))).toBeUndefined()
      // a browser that refuses the insert: the paste lands all the same
      execCommand.mockReturnValue(false)
      pasteParts(field, clip('{date}').e, true)
      expect(field.value).toBe(`a${DATE}d`)
      expect(inputs).toHaveBeenCalledOnce()
      expect(putOf(new Event('input'))).toBeUndefined()
      // a browser whose insert throws: nothing it heard is left over
      execCommand.mockImplementation(() => {
        throw new Error('no')
      })
      expect(() => {
        pasteParts(field, clip('{date}').e, true)
      }).toThrow('no')
      expect(putOf(new Event('input'))).toBeUndefined()
    } finally {
      Reflect.deleteProperty(document, 'execCommand')
    }
  })

  it('in a frame that is not live a tag is pasted as words, the browser’s way', () => {
    const { field, inputs } = fieldOf('ab', 1, 1)
    const c = clip('{date}')
    pasteParts(field, c.e, false)
    expect(c.prevented).not.toHaveBeenCalled()
    expect(field.value).toBe('ab')
    expect(inputs).not.toHaveBeenCalled()
  })
})

describe('isLive', () => {
  it('a template frame is live; a static one, another kind or a frame gone is not', () => {
    expect(isLive('s1', 'd')).toBe(true)
    expect(isLive('s1', 't')).toBe(false)
    expect(isLive('s1', 'gone')).toBe(false)
    expect(isLive('nope', 'd')).toBe(false)
  })
})
