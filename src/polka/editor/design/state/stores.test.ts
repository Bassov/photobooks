import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cropIn, getCrop, subscribeCrop, useCrop } from './crop'
import { getHeld, hold, letGo, subscribeHeld, useHeld } from './held'
import {
  getTyping,
  stopTyping,
  subscribeTyping,
  typeIn,
  useTyping,
} from './typing'

afterEach(() => {
  letGo()
  stopTyping()
  cropIn(null)
})

describe('held', () => {
  it('holds nothing at first; a gesture holds and is let go', () => {
    expect(getHeld()).toEqual({ kind: 'none', snap: null, carried: [] })
    const heard = vi.fn()
    const off = subscribeHeld(heard)
    const moving = { kind: 'move' as const, snap: null, carried: ['f1'] }
    hold(moving)
    expect(getHeld()).toBe(moving)
    letGo()
    expect(getHeld().kind).toBe('none')
    expect(heard).toHaveBeenCalledTimes(2)
    off()
  })

  it('a fresh load holds nothing, and letting go comes back to it', async () => {
    vi.resetModules()
    const fresh = await import('./held')
    const nothing = { kind: 'none', snap: null, carried: [] }
    expect(fresh.getHeld()).toEqual(nothing)
    fresh.hold({ kind: 'turn', snap: null, carried: ['x'] })
    fresh.letGo()
    expect(fresh.getHeld()).toEqual(nothing)
  })

  it('useHeld follows the store', () => {
    const { result } = renderHook(() => useHeld())
    act(() => {
      hold({ kind: 'size', snap: { lines: [], gaps: null }, carried: [] })
    })
    expect(result.current.kind).toBe('size')
  })
})

describe('typing', () => {
  it('a frame typed in, then typing ends', () => {
    expect(getTyping()).toBeNull()
    const heard = vi.fn()
    const off = subscribeTyping(heard)
    typeIn({ frameId: 't1', at: 3, from: 1, key: 'k1' })
    expect(getTyping()).toEqual({ frameId: 't1', at: 3, from: 1, key: 'k1' })
    stopTyping()
    expect(getTyping()).toBeNull()
    expect(heard).toHaveBeenCalledTimes(2)
    off()
  })

  it('useTyping follows the store', () => {
    const { result } = renderHook(() => useTyping())
    act(() => {
      typeIn({ frameId: 't2', at: 0, from: 0, key: 'k2' })
    })
    expect(result.current?.frameId).toBe('t2')
  })
})

describe('crop', () => {
  it('a frame in crop, then none', () => {
    expect(getCrop()).toBeNull()
    const heard = vi.fn()
    const off = subscribeCrop(heard)
    cropIn('f1')
    expect(getCrop()).toBe('f1')
    cropIn(null)
    expect(getCrop()).toBeNull()
    expect(heard).toHaveBeenCalledTimes(2)
    off()
  })

  it('useCrop follows the store', () => {
    const { result } = renderHook(() => useCrop())
    act(() => {
      cropIn('f2')
    })
    expect(result.current).toBe('f2')
  })
})
