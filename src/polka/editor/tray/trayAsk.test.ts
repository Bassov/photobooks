import { describe, expect, it, vi } from 'vitest'
import { askState } from './trayAsk'

describe('askState', () => {
  it('lands open, close, toggle and set on the host setter', () => {
    const setOpen = vi.fn()
    const closed = askState(false, setOpen)
    expect(closed.isOpen).toBe(false)
    expect(closed.point).toBeNull()
    closed.open()
    closed.toggle()
    closed.close()
    closed.setOpen(true)
    closed.setPoint({ x: 0, y: 0 })
    askState(true, setOpen).toggle()
    expect(setOpen.mock.calls).toEqual([
      [true],
      [true],
      [false],
      [true],
      [false],
    ])
    expect(askState(true, setOpen).isOpen).toBe(true)
  })
})
