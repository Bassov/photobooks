import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mountPhotobooks = vi.fn()
const mountPolka = vi.fn()
const holdUiScaleAtOne = vi.fn()

vi.mock('./ui/mountPhotobooks', () => ({
  mountPhotobooks,
}))
vi.mock('./polka/mountPolka', () => ({ mountPolka }))
vi.mock('./ui/uiScale', () => ({ holdUiScaleAtOne }))

const TREE_KEY = 'photobooks.ui.tree.v1'

describe('main entry', () => {
  beforeEach(() => {
    mountPhotobooks.mockClear()
    mountPolka.mockClear()
    holdUiScaleAtOne.mockClear()
    localStorage.removeItem(TREE_KEY)
    vi.resetModules()
  })

  afterEach(() => {
    window.history.replaceState(null, '', '/')
    localStorage.removeItem(TREE_KEY)
    delete document.documentElement.dataset.ui
  })

  it('mounts the product on import with session wiring', async () => {
    await import('./main')
    // The present tree's chunk carries the whole editor: give it time.
    await vi.waitFor(
      () => {
        expect(mountPhotobooks).toHaveBeenCalledOnce()
      },
      { timeout: 20_000 },
    )
    const arg = mountPhotobooks.mock.calls[0]?.[0] as {
      configureSession?: unknown
      createSessionDeps?: unknown
    }
    expect(typeof arg.configureSession).toBe('function')
    expect(typeof arg.createSessionDeps).toBe('function')
    expect(document.documentElement.dataset.ui).toBe('old')
    expect(holdUiScaleAtOne).not.toHaveBeenCalled()
    expect(mountPolka).not.toHaveBeenCalled()
  })

  it('mounts the new tree at one size for ?ui=polka', async () => {
    window.history.replaceState(null, '', '/?ui=polka')

    await import('./main')
    await vi.waitFor(() => {
      expect(mountPolka).toHaveBeenCalledOnce()
    })

    expect(document.documentElement.dataset.ui).toBe('polka')
    expect(holdUiScaleAtOne).toHaveBeenCalledOnce()
    expect(mountPhotobooks).not.toHaveBeenCalled()
    expect(localStorage.getItem(TREE_KEY)).toBe('polka')
  })
})
