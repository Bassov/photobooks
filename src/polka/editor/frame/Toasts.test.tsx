import { act, cleanup, render } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearToasts, say } from '../state/toasts'
import { Toasts } from './Toasts'

const ro = {
  resized: null as (() => void) | null,
  observed: [] as Element[],
  disconnected: 0,
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(fn: () => void) {
        ro.resized = fn
      }
      observe(el: Element) {
        ro.observed.push(el)
      }
      disconnect() {
        ro.disconnected += 1
      }
    },
  )
})

afterEach(() => {
  act(() => {
    clearToasts()
  })
  cleanup()
  vi.unstubAllGlobals()
  ro.resized = null
  ro.observed = []
  ro.disconnected = 0
})

const region = () => document.querySelector<HTMLElement>('.pk-toasts')
const bottomOf = () => region()?.style.getPropertyValue('--pk-toast-bottom')

/** A table whose lower edge stands at `bottom.value` px. */
function tableAt(bottom: { value: number }) {
  const el = document.createElement('main')
  el.getBoundingClientRect = () => ({ bottom: bottom.value }) as DOMRect
  const ref = createRef<HTMLElement>()
  ;(ref as { current: HTMLElement }).current = el
  return { el, ref }
}

describe('Toasts', () => {
  it('stand above the tray by the view, follow the table, and a second replaces the first', () => {
    const bottom = { value: window.innerHeight - 98 }
    const { el, ref } = tableAt(bottom)
    const { rerender, unmount } = render(<Toasts table={ref} view="book" />)
    expect(ro.observed).toEqual([el])
    act(() => {
      say({ key: 'a', text: 'First' })
    })
    expect(bottomOf()).toBe('124px')

    rerender(<Toasts table={ref} view="spread" />)
    expect(bottomOf()).toBe('174px')
    expect(ro.disconnected).toBe(1)

    bottom.value = window.innerHeight - 40
    act(() => {
      ro.resized?.()
    })
    expect(bottomOf()).toBe('116px')

    act(() => {
      say({ key: 'b', text: 'Second' })
    })
    expect(region()?.textContent).toContain('Second')
    unmount()
    expect(ro.disconnected).toBe(2)
  })

  it('on the Cover and an endpaper they stand above the bar under the table, as on a spread (M291)', () => {
    const { ref } = tableAt({ value: window.innerHeight - 98 })
    const { rerender } = render(<Toasts table={ref} view="cover" />)
    act(() => {
      say({ key: 'a', text: 'Photo removed from the cover' })
    })
    expect(bottomOf()).toBe('174px')
    rerender(<Toasts table={ref} view="endpaper" />)
    expect(bottomOf()).toBe('174px')
  })

  it('no table yet: the region stands, nothing observed', () => {
    render(<Toasts table={createRef<HTMLElement>()} view="book" />)
    act(() => {
      say({ key: 'a', text: 'First' })
    })
    expect(region()?.textContent).toContain('First')
    expect(ro.observed).toEqual([])
  })
})
