import { act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { holdLayer, previewLayerMounted } from './previewStore'

// The layer itself is PreviewLayer.test.tsx's: here it only has to be mounted.
vi.mock('./PreviewLayer', async () => {
  const { createElement } = await import('react')
  return {
    PreviewLayer: () => createElement('i', { className: 'stand-in-layer' }),
  }
})

afterEach(() => {
  act(() => {
    window.__polkaPreview?.close()
  })
})

describe('previewTestApi', () => {
  it('opens the Preview through window.__polkaPreview, mounting a layer of its own only when none is', async () => {
    const before = document.body.childElementCount
    await import('./previewTestApi')
    const seam = window.__polkaPreview
    expect(seam?.isOpen()).toBe(false)

    // a layer already mounted (P50b's, in the editor): none of its own
    const release = holdLayer()
    act(() => {
      seam?.open()
    })
    expect(seam?.isOpen()).toBe(true)
    expect(document.body.childElementCount).toBe(before)
    act(() => {
      seam?.close()
    })
    expect(seam?.isOpen()).toBe(false)
    release()

    expect(previewLayerMounted()).toBe(false)
    act(() => {
      seam?.open()
    })
    expect(seam?.isOpen()).toBe(true)
    expect(document.body.childElementCount).toBe(before + 1)
    expect(document.querySelector('.stand-in-layer')).not.toBeNull()
    act(() => {
      seam?.close()
      seam?.open()
    })
    // one layer of its own, once
    expect(document.body.childElementCount).toBe(before + 1)
  })
})
