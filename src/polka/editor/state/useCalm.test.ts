import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CALM_MS, resetCalmForTests, useCalm } from './useCalm'

function store(start: number) {
  let value = start
  const listeners = new Set<() => void>()
  return {
    read: () => value,
    subscribe: (l: () => void) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    set(next: number) {
      value = next
      for (const l of listeners) l()
    },
    listeners,
  }
}

const never = () => false
const always = () => true

describe('useCalm', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
    resetCalmForTests()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('an urgent change reaches the render at once', () => {
    const s = store(1)
    const { result } = renderHook(() => useCalm(s.subscribe, s.read, always))
    act(() => {
      s.set(2)
    })
    expect(result.current).toBe(2)
  })

  it('other changes wait for the beat and land as the latest value', () => {
    const s = store(1)
    const { result } = renderHook(() => useCalm(s.subscribe, s.read, never))
    // the first change after a quiet spell goes at the next turn
    act(() => {
      s.set(2)
      vi.advanceTimersByTime(0)
    })
    expect(result.current).toBe(2)
    act(() => {
      s.set(3)
      s.set(4)
      vi.advanceTimersByTime(CALM_MS - 1)
    })
    expect(result.current).toBe(2)
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(result.current).toBe(4)
  })

  it("two hooks' changes of a beat land at the same beat", () => {
    const a = store(0)
    const b = store(0)
    const { result } = renderHook(() => [
      useCalm(a.subscribe, a.read, never),
      useCalm(b.subscribe, b.read, never),
    ])
    act(() => {
      a.set(1)
      vi.advanceTimersByTime(0)
    })
    act(() => {
      a.set(2)
      vi.advanceTimersByTime(CALM_MS / 2)
      b.set(5)
    })
    expect(result.current).toEqual([1, 0])
    act(() => {
      vi.advanceTimersByTime(CALM_MS / 2)
    })
    expect(result.current).toEqual([2, 5])
  })

  it('a hook gone before its beat reads its store no more', () => {
    const s = store(1)
    const read = vi.fn(s.read)
    const { unmount } = renderHook(() => useCalm(s.subscribe, read, never))
    act(() => {
      s.set(2)
    })
    unmount()
    read.mockClear()
    act(() => {
      vi.advanceTimersByTime(CALM_MS)
    })
    expect(read).not.toHaveBeenCalled()
  })

  it('a change before the subscription is not lost; unmount stops listening', () => {
    const s = store(1)
    const { result, unmount } = renderHook(() => {
      const v = useCalm(s.subscribe, s.read, always)
      if (v === 1) s.set(7)
      return v
    })
    expect(result.current).toBe(7)
    unmount()
    expect(s.listeners.size).toBe(0)
  })
})
