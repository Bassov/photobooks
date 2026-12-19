import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

describe('rulerHint', () => {
  it('says nothing at first; the pointer on a ruler says it, and leaving ends it', async () => {
    // a fresh module: its first value, not one a test before left behind
    vi.resetModules()
    const { RULER_HINT, setOverRuler, useOverRuler } =
      await import('./rulerHint')
    expect(RULER_HINT).toBe('Drag from a ruler to make a guide')
    const { result } = renderHook(() => useOverRuler())
    expect(result.current).toBe(false)
    act(() => {
      setOverRuler(true)
    })
    expect(result.current).toBe(true)
    act(() => {
      setOverRuler(false)
    })
    expect(result.current).toBe(false)
  })
})
