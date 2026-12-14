import { act, cleanup, render } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearToasts, say } from '../state/toasts'
import { Toasts } from './Toasts'

let resized: (() => void) | null = null

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(fn: () => void) {
        resized = fn
      }
      observe() {
        return undefined
      }
      disconnect() {
        return undefined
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
  resized = null
})

const region = () => document.querySelector<HTMLElement>('.pk-toasts')

/** A table whose lower edge stands at `bottom` px. */
function tableAt(bottom: { value: number }) {
  const el = document.createElement('main')
  el.getBoundingClientRect = () => ({ bottom: bottom.value }) as DOMRect
  const ref = createRef<HTMLElement>()
  ;(ref as { current: HTMLElement }).current = el
  return ref
}

describe('Toasts', () => {
  it('stand above the tray by the view, follow the table, and a second replaces the first', () => {
    const bottom = { value: window.innerHeight - 98 }
    const table = tableAt(bottom)
    const { rerender } = render(<Toasts table={table} view="book" />)
    act(() => {
      say({ key: 'a', text: 'First' })
    })
    expect(region()?.style.getPropertyValue('--pk-toast-bottom')).toBe('124px')

    rerender(<Toasts table={table} view="spread" />)
    expect(region()?.style.getPropertyValue('--pk-toast-bottom')).toBe('174px')

    bottom.value = window.innerHeight - 40
    act(() => {
      resized?.()
    })
    expect(region()?.style.getPropertyValue('--pk-toast-bottom')).toBe('116px')

    act(() => {
      say({ key: 'b', text: 'Second' })
    })
    expect(region()?.textContent).toContain('Second')
  })
})
