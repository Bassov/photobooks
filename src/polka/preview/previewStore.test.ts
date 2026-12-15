import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  closePreview,
  getPreview,
  holdLayer,
  openPreview,
  previewLayerMounted,
  usePreview,
} from './previewStore'

afterEach(() => {
  closePreview()
})

describe('previewStore', () => {
  it('opens once with its opener and closes keeping it, for focus to go back', () => {
    const opener = document.createElement('button')
    const { result } = renderHook(() => usePreview())
    expect(result.current).toEqual({ open: false, opener: null })
    act(() => {
      openPreview(opener)
    })
    expect(result.current).toEqual({ open: true, opener })
    const opened = getPreview()
    act(() => {
      openPreview(null)
    })
    expect(getPreview()).toBe(opened)
    act(() => {
      closePreview()
    })
    expect(result.current).toEqual({ open: false, opener })
    const closed = getPreview()
    closePreview()
    expect(getPreview()).toBe(closed)
    openPreview()
    expect(getPreview()).toEqual({ open: true, opener: null })
  })

  it('starts closed and stops telling a listener once it unsubscribes', async () => {
    vi.resetModules()
    const fresh = await import('./previewStore')
    expect(fresh.getPreview()).toEqual({ open: false, opener: null })
    const told = vi.fn()
    const stop = fresh.subscribePreview(told)
    fresh.openPreview()
    expect(told).toHaveBeenCalledOnce()
    stop()
    fresh.closePreview()
    expect(told).toHaveBeenCalledOnce()
  })

  it('counts the layers mounted', () => {
    expect(previewLayerMounted()).toBe(false)
    const one = holdLayer()
    const two = holdLayer()
    expect(previewLayerMounted()).toBe(true)
    one()
    expect(previewLayerMounted()).toBe(true)
    two()
    expect(previewLayerMounted()).toBe(false)
  })
})
