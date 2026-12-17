import { act, cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import { dispatchBookOp, resetBookStore } from '../../../../editor/bookStore'
import { registeredKeymap } from '../../../../editor/editorKeymap'
import { resetFrameSelection } from '../../../../editor/frameSelection'
import { setHidden } from '../../../kitDesign'
import { open, pickFrame, resetView } from '../../state/view'
import { choose } from '../select/usePress'
import { getTyping, stopTyping } from '../state/typing'
import { startTyping } from '../text/useTextTool'
import { Typing } from './Typing'

const text = (id: string, locked = false) =>
  makeFrame({
    id,
    kind: 'text',
    locked,
    // 240 × 120 px on the paper below: big enough for the handles' line set
    rect: { x: 10, y: 10, width: 120, height: 60 },
    content: { type: 'static', text: 'Hello' },
  })

beforeEach(() => {
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  })
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      spreads: [
        makeSpread({ id: 's0', frames: [] }),
        makeSpread({ id: 's1', frames: [text('t'), text('l', true)] }),
        makeSpread({ id: 's2', frames: [text('u')] }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  open('s1')
})

afterEach(() => {
  cleanup()
  stopTyping()
  resetFrameSelection()
  resetView()
  resetBookStore()
  document.body.innerHTML = ''
})

function mount(inTable = true) {
  const table = document.createElement('div')
  table.className = inTable ? 'pk-design-table' : 'elsewhere'
  table.tabIndex = 0
  table.innerHTML = `<div class="pk-design-paper"></div>
    <div data-frame="t"></div>
    <div class="spread-frame" data-frame-id="t"><div class="spread-frame-body"><div style="font-size: 13px">Hello</div></div></div>
    <div class="over"></div>`
  document.body.append(table)
  const paper = table.querySelector('.pk-design-paper')
  if (paper === null) throw new Error('no paper')
  paper.getBoundingClientRect = () => new DOMRect(0, 0, 1120, 420)
  const over = table.querySelector<HTMLElement>('.over')
  if (over === null) throw new Error('no over')
  const view = render(createElement(Typing), { container: over })
  const field = () => table.querySelector('textarea')
  return { table, field, unmount: view.unmount }
}

const typeIn = (id: string) => {
  act(() => {
    startTyping('s1', id, 0)
  })
}

const marks = () =>
  [...document.querySelectorAll('.pk-text-over')].map((m) =>
    m.getAttribute('data-mark'),
  )

describe('Typing', () => {
  it('at rest: no field; Enter is held while Design shows', () => {
    const { field, unmount } = mount()
    expect(field()).toBeNull()
    const ids = () => registeredKeymap().map((e) => e.id)
    expect(ids()).toContain('design-text-enter')
    unmount()
    expect(ids()).not.toContain('design-text-enter')
  })

  it('typing in a frame shows the field with its words; Esc ends typing and the table takes the focus', () => {
    const { field, table } = mount()
    typeIn('t')
    const f = field()
    expect(f?.value).toBe('Hello')
    expect(document.activeElement).toBe(f)
    act(() => {
      f?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      )
    })
    expect(getTyping()).toBeNull()
    expect(field()).toBeNull()
    expect(document.activeElement).toBe(table)
  })

  it('the focus going out of the table ends typing; inside it, typing goes on', () => {
    const { table } = mount()
    typeIn('t')
    act(() => {
      table.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    expect(getTyping()?.frameId).toBe('t')
    const panel = document.createElement('button')
    document.body.append(panel)
    act(() => {
      panel.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    expect(getTyping()).toBeNull()
    act(() => {
      panel.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    expect(getTyping()).toBeNull()
  })

  it('the frame typed in going away ends typing', () => {
    mount()
    typeIn('t')
    act(() => {
      dispatchBookOp({ type: 'removeFrames', spreadId: 's1', frameIds: ['t'] })
    })
    expect(getTyping()).toBeNull()
  })

  it('the spread left ends typing; so does Design left', () => {
    const { unmount } = mount()
    typeIn('t')
    act(() => {
      open('s2')
    })
    expect(getTyping()).toBeNull()
    act(() => {
      open('s1')
    })
    typeIn('t')
    unmount()
    expect(getTyping()).toBeNull()
  })

  it('the + of the one picked frame stands clear of its handles; a locked pick shows none, so its + rests', () => {
    mount()
    act(() => {
      setHidden('t', 1)
      setHidden('l', 1)
    })
    expect(marks()).toEqual(['rest', 'rest'])
    act(() => {
      pickFrame('t')
    })
    expect(marks()).toEqual(['handle', 'rest'])
    act(() => {
      pickFrame('l')
    })
    expect(marks()).toEqual(['rest', 'rest'])
    act(() => {
      choose('s1', ['t', 'l'])
    })
    expect(marks()).toEqual(['rest', 'rest'])
  })

  it('the table’s ways in are live: a double click on the words starts typing; the field takes the engine’s type', () => {
    const { table, field } = mount()
    act(() => {
      table
        .querySelector('[data-frame="t"]')
        ?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    })
    expect(getTyping()?.frameId).toBe('t')
    expect(field()?.style.fontSize).toBe('13px')
  })

  it('Esc gives the table the focus without scrolling', () => {
    const { table, field } = mount()
    const focus = vi.spyOn(table, 'focus')
    typeIn('t')
    act(() => {
      field()?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      )
    })
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('the focus going out is heard before anything on its way stops it', () => {
    mount()
    typeIn('t')
    const panel = document.createElement('button')
    panel.addEventListener('focusin', (e) => {
      e.stopPropagation()
    })
    document.body.append(panel)
    act(() => {
      panel.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    expect(getTyping()).toBeNull()
  })

  it('outside a Design table: any focus ends typing, Esc ends it too', () => {
    const { table, field } = mount(false)
    typeIn('t')
    act(() => {
      table.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    expect(getTyping()).toBeNull()
    typeIn('t')
    act(() => {
      field()?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      )
    })
    expect(getTyping()).toBeNull()
  })
})
