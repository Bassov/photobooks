import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { stopTyping, typeIn } from '../state/typing'
import { useSizeWhileTyping } from './useSizeWhileTyping'

beforeEach(() => {
  document.body.innerHTML = `
    <div class="pk-design-table"><div class="pk-table-view">
      <div data-frame="t"><i data-word></i></div>
      <div data-hit="s"></div>
      <textarea></textarea>
    </div></div>`
})

afterEach(() => {
  stopTyping()
  document.body.innerHTML = ''
})

function el(sel: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(sel)
  if (found === null) throw new Error(`no ${sel}`)
  return found
}

const table = () => el('.pk-design-table')
const typing = () => {
  typeIn({ frameId: 't', at: 0, from: 0, key: 'k' })
}

function press(target: Element, button = 0) {
  target.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, button }),
  )
}

/** A key pressed in the field: whether it went through (not prevented) and reached the field. */
function key(name: string): { printed: boolean; heard: boolean } {
  let heard = false
  const field = el('textarea')
  const hear = () => {
    heard = true
  }
  field.addEventListener('keydown', hear)
  const e = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
  })
  field.dispatchEvent(e)
  field.removeEventListener('keydown', hear)
  return { printed: !e.defaultPrevented, heard }
}

describe('useSizeWhileTyping', () => {
  // first: nothing is held before any press
  it('holds nothing to begin with', () => {
    renderHook(() => {
      useSizeWhileTyping(table)
    })
    typing()
    expect(key('a').printed).toBe(true)
  })

  it('hears the press and the release before anyone who may stop them', () => {
    renderHook(() => {
      useSizeWhileTyping(table)
    })
    typing()
    const stop = (e: Event) => {
      e.stopPropagation()
    }
    const hit = el('[data-hit]')
    for (const type of ['pointerdown', 'pointerup', 'pointercancel'])
      hit.addEventListener(type, stop)
    press(hit)
    expect(key('a').printed).toBe(false)
    hit.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    expect(key('a').printed).toBe(true)
    press(hit)
    hit.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }))
    expect(key('a').printed).toBe(true)
  })

  it('a table drawn later is listened to', () => {
    const { rerender } = renderHook(
      ({ find }) => {
        useSizeWhileTyping(find)
      },
      { initialProps: { find: (): Element | null => null } },
    )
    rerender({ find: table })
    typing()
    press(el('[data-hit]'))
    expect(key('a').printed).toBe(false)
  })

  it('while a handle of the frame typed in is held, a key prints nothing and the field hears none; Esc is the sizing’s', () => {
    renderHook(() => {
      useSizeWhileTyping(table)
    })
    typing()
    press(el('[data-hit]'))
    expect(key('a')).toEqual({ printed: false, heard: false })
    expect(key('Backspace')).toEqual({ printed: false, heard: false })
    expect(key('Escape')).toEqual({ printed: true, heard: true })
    window.dispatchEvent(new PointerEvent('pointerup'))
    expect(key('a')).toEqual({ printed: true, heard: true })
    press(el('[data-hit]'))
    window.dispatchEvent(new PointerEvent('pointercancel'))
    expect(key('a')).toEqual({ printed: true, heard: true })
  })

  it('holds nothing: a press on the words, another button, a handle with nothing typed in', () => {
    renderHook(() => {
      useSizeWhileTyping(table)
    })
    press(el('[data-hit]'))
    expect(key('a').printed).toBe(true)
    typing()
    press(el('[data-word]'))
    expect(key('a').printed).toBe(true)
    press(el('[data-hit]'), 2)
    expect(key('a').printed).toBe(true)
  })

  it('lets go of its listeners, and of a held handle, when unmounted', () => {
    const { unmount } = renderHook(() => {
      useSizeWhileTyping(table)
    })
    typing()
    press(el('[data-hit]'))
    unmount()
    expect(key('a').printed).toBe(true)
    press(el('[data-hit]'))
    expect(key('a').printed).toBe(true)
    // mounted again, the handle it held is not held
    renderHook(() => {
      useSizeWhileTyping(table)
    })
    expect(key('a').printed).toBe(true)
  })

  it('without a table, listens to nothing', () => {
    document.body.innerHTML = ''
    renderHook(() => {
      useSizeWhileTyping(() => null)
    })
    typing()
    document.body.innerHTML = '<textarea></textarea>'
    expect(key('a').printed).toBe(true)
  })
})
