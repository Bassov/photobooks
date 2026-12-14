import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import {
  end,
  gap,
  getCarry,
  over,
  start,
  subscribeCarry,
  useCarry,
} from './carry'

afterEach(() => {
  end()
})

const IDLE = { what: null, over: null, gap: null }

describe('carry', () => {
  it('starts, moves over a target and a gap, and ends', () => {
    start({ kind: 'photos', assetIds: ['a', 'b'] })
    over({ kind: 'frame', spreadId: 's', frameId: 'f' })
    expect(getCarry()).toEqual({
      what: { kind: 'photos', assetIds: ['a', 'b'] },
      over: { kind: 'frame', spreadId: 's', frameId: 'f' },
      gap: null,
    })
    start({ kind: 'spread', spreadId: 's' })
    expect(getCarry().over).toBeNull()
    gap(2)
    expect(getCarry().gap).toBe(2)
    gap(null)
    over(null)
    expect(getCarry()).toEqual({
      ...IDLE,
      what: { kind: 'spread', spreadId: 's' },
    })
    end()
    expect(getCarry()).toEqual(IDLE)
  })

  it('a component reads the carry as it changes', () => {
    const { result, unmount } = renderHook(() => useCarry())
    expect(result.current).toEqual(IDLE)
    act(() => {
      start({ kind: 'photos', assetIds: ['a'] })
    })
    expect(result.current.what).toEqual({ kind: 'photos', assetIds: ['a'] })
    unmount()
  })

  it('nothing carried: over and gap do nothing', () => {
    const fn = vi.fn()
    const stop = subscribeCarry(fn)
    over({ kind: 'tray' })
    gap(1)
    end()
    expect(getCarry()).toEqual(IDLE)
    expect(fn).not.toHaveBeenCalled()
    start({ kind: 'photos', assetIds: ['a'] })
    expect(fn).toHaveBeenCalledOnce()
    stop()
    end()
    expect(fn).toHaveBeenCalledOnce()
  })
})
