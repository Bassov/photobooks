import { act, cleanup, render } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  resetBookStore,
  undoBook,
} from '../../../../editor/bookStore'
import { partChar } from '../../../kitDesign'
import {
  getTyping,
  stopTyping,
  subscribeTyping,
  typeIn,
  type Typing,
} from '../state/typing'
import { putIn } from './textModel'
import { TypingField, type TypingFieldProps } from './TypingField'

const D = partChar('Date')
const T = partChar('Title')

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      spreads: [
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({
              id: 't',
              kind: 'text',
              rect: { x: 10, y: 10, width: 60, height: 14 },
              content: { type: 'static', text: 'Hello' },
            }),
          ],
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  stopTyping()
  resetBookStore()
  document.body.innerHTML = ''
})

const stay = (over: Partial<Typing> = {}): Typing => ({
  frameId: 't',
  at: 5,
  from: 5,
  key: 'design-text:1',
  ...over,
})

function mount(over: Partial<TypingFieldProps> = {}, inTable = true) {
  const table = document.createElement('div')
  table.className = inTable ? 'pk-design-table' : 'elsewhere'
  table.tabIndex = 0
  document.body.append(table)
  const onLeave = vi.fn()
  const typing = stay()
  typeIn(typing)
  const props: TypingFieldProps = {
    spreadId: 's1',
    typing,
    text: 'Hello',
    box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
    words: () => null,
    onLeave,
    ...over,
  }
  const view = render(createElement(TypingField, props), { container: table })
  const field = table.querySelector('textarea')
  if (field === null) throw new Error('no field')
  const again = (next: Partial<TypingFieldProps>) => {
    view.rerender(createElement(TypingField, { ...props, ...next }))
  }
  return { field, table, onLeave, again, unmount: view.unmount }
}

/** How many times the store hears a caret from now on. */
function heard() {
  let n = 0
  const stop = subscribeTyping(() => {
    n += 1
  })
  return {
    count: () => n,
    stop,
  }
}

const keyUp = (field: HTMLTextAreaElement) => {
  act(() => {
    field.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' }))
  })
}

const words = () =>
  getBookStoreSnapshot().book.spreads[0]?.frames[0]?.content ?? null

function type(field: HTMLTextAreaElement, value: string) {
  field.value = value
  field.setSelectionRange(value.length, value.length)
  act(() => {
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('TypingField', () => {
  it('is an unseen textarea over the frame holding the stay’s text, focused, its caret where the store says', () => {
    const { field } = mount()
    expect(field.getAttribute('aria-label')).toBe('Text')
    expect(field.value).toBe('Hello')
    expect(document.activeElement).toBe(field)
    expect(field.style.left).toBe('10%')
    expect(field.style.top).toBe('20%')
    expect(field.style.width).toBe('30%')
    expect(field.style.height).toBe('40%')
    expect(field.style.opacity).toBe('0')
    expect(field.style.pointerEvents).toBe('none')
    expect([field.selectionStart, field.selectionEnd]).toEqual([5, 5])
  })

  it('each input lands in the book with part characters as tags, all under the stay’s key: one undo step', () => {
    const { field } = mount()
    type(field, 'Hello w')
    type(field, `Hello ${D}`)
    expect(words()).toEqual({ type: 'static', text: 'Hello {date}' })
    expect(getTyping()).toMatchObject({ at: 7, from: 7 })
    act(() => {
      undoBook()
    })
    expect(words()).toEqual({ type: 'static', text: 'Hello' })
  })

  it('the field’s selection goes to the store when keys or a pick move it', () => {
    const { field } = mount()
    field.setSelectionRange(1, 3, 'backward')
    act(() => {
      field.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' }))
    })
    expect(getTyping()).toMatchObject({ at: 1, from: 3 })
    field.setSelectionRange(0, 2, 'forward')
    act(() => {
      field.dispatchEvent(new Event('select'))
    })
    expect(getTyping()).toMatchObject({ at: 2, from: 0 })
    field.setSelectionRange(4, 4)
    act(() => {
      document.dispatchEvent(new Event('selectionchange'))
    })
    expect(getTyping()).toMatchObject({ at: 4, from: 4, key: 'design-text:1' })
  })

  it('a caret placed from outside moves the field’s selection, a backward pick backward', () => {
    const { field, again } = mount()
    again({ typing: stay({ at: 1, from: 4 }) })
    expect([
      field.selectionStart,
      field.selectionEnd,
      field.selectionDirection,
    ]).toEqual([1, 4, 'backward'])
    again({ typing: stay({ at: 3, from: 0 }) })
    expect([
      field.selectionStart,
      field.selectionEnd,
      field.selectionDirection,
    ]).toEqual([0, 3, 'forward'])
    field.blur()
    again({ typing: stay({ at: 2, from: 2 }) })
    expect(document.activeElement).toBe(field)
    expect([field.selectionStart, field.selectionEnd]).toEqual([2, 2])
  })

  it('a caret the field already shows is left alone', () => {
    const { field, again } = mount()
    const set = vi.spyOn(field, 'setSelectionRange')
    again({ typing: stay({ at: 5, from: 5, key: 'design-text:1' }) })
    expect(set).not.toHaveBeenCalled()
  })

  it('Esc leaves, unless an IME is composing; other keys do not', () => {
    const { field, onLeave } = mount()
    const esc = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    })
    const outside = vi.fn()
    document.body.addEventListener('keydown', outside)
    field.dispatchEvent(esc)
    expect(onLeave).toHaveBeenCalledTimes(1)
    expect(esc.defaultPrevented).toBe(true)
    expect(outside).not.toHaveBeenCalled()
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', isComposing: true }),
    )
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(onLeave).toHaveBeenCalledTimes(1)
    document.body.removeEventListener('keydown', outside)
  })

  it('the table taking the focus mid-stay gives it back; elsewhere, or once the stay ended, it stays away', () => {
    // jsdom moves the focus after the blur handler ran, so the handler's ask is read off `focus`
    const { field, table } = mount()
    const focus = vi.spyOn(field, 'focus')
    const blur = (to: Element | null) => {
      field.dispatchEvent(new FocusEvent('blur', { relatedTarget: to }))
    }
    blur(table)
    expect(focus).toHaveBeenCalledTimes(1)
    blur(document.body)
    blur(null)
    expect(focus).toHaveBeenCalledTimes(1)
    act(() => {
      stopTyping()
    })
    blur(table)
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('takes the type of the engine’s words, again when the frame’s size changes', () => {
    const line = document.createElement('div')
    line.style.fontSize = '12px'
    line.style.letterSpacing = '1px'
    document.body.append(line)
    const { field, again } = mount({ words: () => line })
    expect(field.style.fontSize).toBe('12px')
    expect(field.style.letterSpacing).toBe('1px')
    line.style.fontSize = '20px'
    again({ words: () => line })
    expect(field.style.fontSize).toBe('12px')
    again({ words: () => line, box: { x: 0.1, y: 0.2, w: 0.5, h: 0.4 } })
    expect(field.style.fontSize).toBe('20px')
  })

  it('takes the focus without scrolling the table; no spelling marks, no autofill', () => {
    const focus = vi.spyOn(HTMLTextAreaElement.prototype, 'focus')
    const { field } = mount()
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(field.getAttribute('spellcheck')).toBe('false')
    expect(field.getAttribute('autocomplete')).toBe('off')
    expect(field.style.position).toBe('absolute')
    expect(field.className).toBe('pk-typing-field')
    focus.mockRestore()
  })

  it('the store hears the caret only when it moved: its end, its start, either', () => {
    const { field, again } = mount()
    again({ typing: stay({ at: 2, from: 2 }) })
    const store = heard()
    field.setSelectionRange(2, 2)
    keyUp(field)
    expect(store.count()).toBe(0)
    field.setSelectionRange(2, 4, 'backward')
    keyUp(field)
    expect(getTyping()).toMatchObject({ at: 2, from: 4 })
    field.setSelectionRange(1, 4, 'backward')
    keyUp(field)
    expect(getTyping()).toMatchObject({ at: 1, from: 4 })
    field.setSelectionRange(1, 3, 'backward')
    keyUp(field)
    expect(getTyping()).toMatchObject({ at: 1, from: 3 })
    expect(store.count()).toBe(3)
    store.stop()
  })

  it('a stay ended, or another stay, takes no caret from the field', () => {
    const { field } = mount()
    act(() => {
      typeIn(stay({ key: 'design-text:2' }))
    })
    field.setSelectionRange(1, 1)
    keyUp(field)
    expect(getTyping()).toMatchObject({ at: 5, key: 'design-text:2' })
    act(() => {
      stopTyping()
    })
    keyUp(field)
    expect(getTyping()).toBeNull()
  })

  it('a caret placed from outside sets the range when only its end or only its start moved', () => {
    const { field, again } = mount()
    const range = () => [
      field.selectionStart,
      field.selectionEnd,
      field.selectionDirection,
    ]
    again({ typing: stay({ at: 5, from: 2 }) })
    expect(range()).toEqual([2, 5, 'forward'])
    again({ typing: stay({ at: 5, from: 5 }) })
    expect(range()).toEqual([5, 5, 'forward'])
    again({ typing: stay({ at: 2, from: 5 }) })
    expect(range()).toEqual([2, 5, 'backward'])
  })

  it('a caret the field moved itself is not set again; a field already focused is not focused again', () => {
    const { field, again } = mount()
    field.setSelectionRange(3, 3)
    keyUp(field)
    const set = vi.spyOn(field, 'setSelectionRange')
    const focus = vi.spyOn(field, 'focus')
    again({ typing: stay({ at: 3, from: 3 }) })
    expect(set).not.toHaveBeenCalled()
    again({ typing: stay({ at: 1, from: 1 }) })
    expect(set).toHaveBeenCalledTimes(1)
    expect(focus).not.toHaveBeenCalled()
  })

  it('outside a table a blur to nowhere is let go', () => {
    const { field } = mount({}, false)
    const focus = vi.spyOn(field, 'focus')
    field.dispatchEvent(new FocusEvent('blur', { relatedTarget: null }))
    expect(focus).not.toHaveBeenCalled()
  })

  it('the table taking the focus is answered without scrolling', () => {
    const { field, table } = mount()
    const focus = vi.spyOn(field, 'focus')
    field.dispatchEvent(new FocusEvent('blur', { relatedTarget: table }))
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('gone, the field hears nothing more', () => {
    const { field, onLeave, unmount } = mount()
    const store = heard()
    unmount()
    field.value = 'Gone'
    field.setSelectionRange(1, 1)
    field.dispatchEvent(new Event('input'))
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    field.dispatchEvent(new KeyboardEvent('keyup', { key: 'a' }))
    field.dispatchEvent(new Event('select'))
    document.dispatchEvent(new Event('selectionchange'))
    field.dispatchEvent(new FocusEvent('blur', { relatedTarget: null }))
    expect(words()).toEqual({ type: 'static', text: 'Hello' })
    expect(onLeave).not.toHaveBeenCalled()
    expect(store.count()).toBe(0)
    store.stop()
  })

  it('the engine’s words drawn later are read when the frame’s size changes', () => {
    const line = document.createElement('div')
    line.style.fontSize = '14px'
    document.body.append(line)
    const { field, again } = mount()
    expect(field.style.fontSize).toBe('')
    again({ words: () => line, box: { x: 0.1, y: 0.2, w: 0.6, h: 0.4 } })
    expect(field.style.fontSize).toBe('14px')
  })

  it('a later text of the frame never resets the stay’s value', () => {
    const { field, again } = mount()
    again({ text: 'Other' })
    expect(field.value).toBe('Hello')
  })

  it('an old `{title}` chip keeps its tag through typing, cut and paste, the browser’s undo; Insert’s is `{bookTitle}` (M349)', () => {
    act(() => {
      dispatchBookOp({
        type: 'addFrame',
        spreadId: 's1',
        rect: { x: 100, y: 10, width: 50, height: 50 },
        id: 'p',
      })
      dispatchBookOp({
        type: 'editText',
        spreadId: 's1',
        frameId: 't',
        text: 'Sea {title}',
      })
      dispatchBookOp({
        type: 'setTextLive',
        spreadId: 's1',
        frameId: 't',
        live: true,
      })
    })
    const { field } = mount({ text: `Sea ${T}` })
    const said = () => {
      const c = words()
      return c?.type === 'template' ? c.template : c?.text
    }
    type(field, `Sea ${T}!`)
    expect(said()).toBe('Sea {title}!')
    // the browser's undo takes the chip out and brings it back
    type(field, 'Sea !')
    expect(said()).toBe('Sea !')
    type(field, `Sea ${T}!`)
    expect(said()).toBe('Sea {title}!')
    // cut and paste: the clipboard holds its own tag, the paste lands it again
    const board = new Map<string, string>()
    const send = (kind: string) => {
      const e = new Event(kind, { cancelable: true })
      Object.defineProperty(e, 'clipboardData', {
        value: {
          setData: (t: string, v: string) => board.set(t, v),
          getData: (t: string) => board.get(t) ?? '',
        },
      })
      act(() => {
        field.dispatchEvent(e)
      })
    }
    field.setSelectionRange(4, 5)
    send('cut')
    expect(board.get('text/plain')).toBe('{title}')
    expect(said()).toBe('Sea !')
    field.setSelectionRange(0, 0)
    send('paste')
    expect(said()).toBe('{title}Sea !')
    // a pasted tag lands as itself, a chip taken out earlier in the stay or not
    board.set('text/plain', '{bookTitle}')
    field.setSelectionRange(4, 4)
    send('paste')
    expect(said()).toBe('{title}Sea{bookTitle} !')
    // a chip Insert puts in is the book's title, a chip taken out earlier in the stay or not
    field.setSelectionRange(field.value.length, field.value.length)
    act(() => {
      putIn(field, T, ['{bookTitle}'])
    })
    expect(said()).toBe('{title}Sea{bookTitle} !{bookTitle}')
  })

  it('a cut is the browser’s own edit: its Ctrl Z brings the words back, chips with their own tags, and the typing before it stays undoable (M357)', () => {
    act(() => {
      dispatchBookOp({
        type: 'addFrame',
        spreadId: 's1',
        rect: { x: 100, y: 10, width: 50, height: 50 },
        id: 'p',
      })
      dispatchBookOp({
        type: 'editText',
        spreadId: 's1',
        frameId: 't',
        text: 'Sea {title}{bookTitle}',
      })
      dispatchBookOp({
        type: 'setTextLive',
        spreadId: 's1',
        frameId: 't',
        live: true,
      })
    })
    const { field, onLeave } = mount({ text: `Sea ${T}${T}` })
    const said = () => {
      const c = words()
      return c?.type === 'template' ? c.template : c?.text
    }
    // the browser's field: its own edits (typing, the delete) go on its undo stack, Ctrl Z puts the last one back
    const stack: string[] = []
    const edit = (value: string) => {
      stack.push(field.value)
      type(field, value)
    }
    const ctrlZ = () => {
      type(field, stack.pop() ?? field.value)
    }
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: (command: string) => {
        const { value, selectionStart, selectionEnd } = field
        if (command !== 'delete') return false
        edit(value.slice(0, selectionStart) + value.slice(selectionEnd))
        return true
      },
    })
    const board = new Map<string, string>()
    const cut = () => {
      const e = new Event('cut', { cancelable: true })
      Object.defineProperty(e, 'clipboardData', {
        value: { setData: (t: string, v: string) => board.set(t, v) },
      })
      act(() => {
        field.dispatchEvent(e)
      })
    }
    try {
      edit(`Sea ${T}${T} abc def`)
      expect(said()).toBe('Sea {title}{bookTitle} abc def')
      // a pick of words cut, then Ctrl Z: the words are back; again: the typing before is undone
      field.setSelectionRange(field.value.length - 3, field.value.length)
      cut()
      expect(board.get('text/plain')).toBe('def')
      expect(said()).toBe('Sea {title}{bookTitle} abc ')
      ctrlZ()
      expect(said()).toBe('Sea {title}{bookTitle} abc def')
      ctrlZ()
      expect(said()).toBe('Sea {title}{bookTitle}')
      // the chips cut come back each with its own tag
      field.setSelectionRange(4, 6)
      cut()
      expect(board.get('text/plain')).toBe('{title}{bookTitle}')
      expect(said()).toBe('Sea ')
      ctrlZ()
      expect(said()).toBe('Sea {title}{bookTitle}')
      // Ctrl A + Ctrl X, Ctrl Z, Esc: the words stay
      field.setSelectionRange(0, field.value.length)
      cut()
      expect(said()).toBe('')
      ctrlZ()
      act(() => {
        field.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }),
        )
      })
      expect(onLeave).toHaveBeenCalledOnce()
      expect(said()).toBe('Sea {title}{bookTitle}')
    } finally {
      Reflect.deleteProperty(document, 'execCommand')
    }
  })

  it('a paste of parts is the browser’s own edit: Ctrl Z takes the paste out, the next brings the cut back with its tags; never more copies than pasted (M358)', () => {
    act(() => {
      dispatchBookOp({
        type: 'addFrame',
        spreadId: 's1',
        rect: { x: 100, y: 10, width: 50, height: 50 },
        id: 'p',
      })
      dispatchBookOp({
        type: 'editText',
        spreadId: 's1',
        frameId: 't',
        text: 'Sea {title} abc',
      })
      dispatchBookOp({
        type: 'setTextLive',
        spreadId: 's1',
        frameId: 't',
        live: true,
      })
    })
    const { field } = mount({ text: `Sea ${T} abc` })
    const said = () => {
      const c = words()
      return c?.type === 'template' ? c.template : c?.text
    }
    // the browser's field: its own edits (the delete, the insert) go on its undo stack, Ctrl Z puts the last one back
    const stack: string[] = []
    const ctrlZ = () => {
      type(field, stack.pop() ?? field.value)
    }
    const commands: string[] = []
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: (command: string, _ui: boolean, s = '') => {
        commands.push(command)
        const { value, selectionStart, selectionEnd } = field
        stack.push(value)
        type(
          field,
          value.slice(0, selectionStart) + s + value.slice(selectionEnd),
        )
        // the browser's edit leaves the caret after what it put in
        const caret = selectionStart + s.length
        field.setSelectionRange(caret, caret)
        return true
      },
    })
    const board = new Map<string, string>()
    const send = (kind: string) => {
      const e = new Event(kind, { cancelable: true })
      Object.defineProperty(e, 'clipboardData', {
        value: {
          setData: (t: string, v: string) => board.set(t, v),
          getData: (t: string) => board.get(t) ?? '',
        },
      })
      act(() => {
        field.dispatchEvent(e)
      })
    }
    const all = () => {
      field.setSelectionRange(0, field.value.length)
    }
    try {
      // Ctrl A, Ctrl X, Ctrl V, Ctrl Z: the paste goes out; Ctrl Z: the cut words are back, the chip as `{title}`
      all()
      send('cut')
      expect(said()).toBe('')
      send('paste')
      expect(commands).toEqual(['delete', 'insertText'])
      expect(said()).toBe('Sea {title} abc')
      ctrlZ()
      expect(said()).toBe('')
      ctrlZ()
      expect(said()).toBe('Sea {title} abc')
      // cut, two pastes: Ctrl Z takes out one at a time, then the cut comes back
      all()
      send('cut')
      send('paste')
      send('paste')
      expect(said()).toBe('Sea {title} abcSea {title} abc')
      ctrlZ()
      expect(said()).toBe('Sea {title} abc')
      ctrlZ()
      expect(said()).toBe('')
      ctrlZ()
      expect(said()).toBe('Sea {title} abc')
      // a pasted chip takes the clipboard's tag, not the one the stay took out
      field.setSelectionRange(4, 5)
      send('cut')
      board.set('text/plain', '{bookTitle}')
      send('paste')
      expect(said()).toBe('Sea {bookTitle} abc')
      ctrlZ()
      expect(said()).toBe('Sea  abc')
      // plain words with no part are the browser's own paste
      board.set('text/plain', 'plain')
      send('paste')
      expect(commands).toHaveLength(7)
    } finally {
      Reflect.deleteProperty(document, 'execCommand')
    }
  })

  it('its frame gone mid-stay, an input lands nothing and breaks nothing', () => {
    const { field } = mount()
    act(() => {
      dispatchBookOp({ type: 'removeFrames', spreadId: 's1', frameIds: ['t'] })
    })
    expect(() => {
      type(field, 'Hello!')
    }).not.toThrow()
    expect(getBookStoreSnapshot().book.spreads[0]?.frames).toEqual([])
  })

  it('the system clipboard: copy and cut give a part as its tag, a pasted tag lands as the part; gone, it hears none', () => {
    const { field, unmount } = mount({ text: `${D} x` })
    const board = new Map<string, string>()
    const send = (type: string) => {
      const e = new Event(type, { cancelable: true })
      Object.defineProperty(e, 'clipboardData', {
        value: {
          setData: (t: string, v: string) => board.set(t, v),
          getData: (t: string) => board.get(t) ?? '',
        },
      })
      field.dispatchEvent(e)
      return e.defaultPrevented
    }
    const words = () => {
      const f = getBookStoreSnapshot().book.spreads[0]?.frames[0]
      return f?.content?.type === 'template'
        ? f.content.template
        : f?.content?.text
    }
    field.setSelectionRange(0, 3)
    expect(send('copy')).toBe(true)
    expect(board.get('text/plain')).toBe('{date} x')
    expect(field.value).toBe(`${D} x`)
    expect(send('cut')).toBe(true)
    expect(field.value).toBe('')
    expect(words()).toBe('')
    // a static frame keeps a pasted tag as words (the browser's paste); a live one takes it as the part
    expect(send('paste')).toBe(false)
    // live: anchored to a photo frame of its spread
    dispatchBookOp({
      type: 'addFrame',
      spreadId: 's1',
      rect: { x: 100, y: 10, width: 50, height: 50 },
      id: 'p',
    })
    dispatchBookOp({
      type: 'setTextLive',
      spreadId: 's1',
      frameId: 't',
      live: true,
    })
    expect(send('paste')).toBe(true)
    expect(field.value).toBe(`${D} x`)
    expect(words()).toBe('{date} x')
    unmount()
    board.set('text/plain', 'gone')
    field.setSelectionRange(0, 3)
    expect(send('copy')).toBe(false)
    expect(send('paste')).toBe(false)
    expect(send('cut')).toBe(false)
  })
})
