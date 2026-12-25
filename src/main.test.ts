import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mountPolka = vi.fn()
const holdUiScaleAtOne = vi.fn()

vi.mock('./polka/mountPolka', () => ({ mountPolka }))
vi.mock('./ui/uiScale', () => ({ holdUiScaleAtOne }))

const TREE_KEY = 'photobooks.ui.tree.v1'

describe('main entry', () => {
  beforeEach(() => {
    mountPolka.mockClear()
    holdUiScaleAtOne.mockClear()
    localStorage.removeItem(TREE_KEY)
    vi.resetModules()
  })

  afterEach(() => {
    vi.doUnmock('./treeChunk')
    window.history.replaceState(null, '', '/')
    localStorage.removeItem(TREE_KEY)
  })

  it('mounts Polka at one size with nothing stored', async () => {
    await import('./main')

    await vi.waitFor(() => {
      expect(mountPolka).toHaveBeenCalledOnce()
    })
    expect(holdUiScaleAtOne).toHaveBeenCalledOnce()
    expect(document.documentElement.dataset.ui).toBeUndefined()
  })

  // `?ui=<tree>` is what an old bookmark carries; main no longer reads it.
  it.each(['', '?ui=' + 'old', '?ui=' + 'polka'])(
    'mounts Polka at /%s and forgets a remembered old choice',
    async (query) => {
      window.history.replaceState(null, '', `/${query}`)
      localStorage.setItem(TREE_KEY, 'old')

      await import('./main')

      await vi.waitFor(() => {
        expect(mountPolka).toHaveBeenCalledOnce()
      })
      expect(localStorage.getItem(TREE_KEY)).toBeNull()
    },
  )

  it('sends a tree chunk that fails to load to stale-chunk recovery', async () => {
    // Arrange: Polka's chunk is gone (a deploy under an open tab)
    const recover = vi.fn(() => Promise.resolve('reloading' as const))
    mountPolka.mockImplementationOnce(() => {
      throw new Error('Failed to fetch dynamically imported module: /a.js')
    })
    vi.doMock('./treeChunk', async (importOriginal) => ({
      ...(await importOriginal<typeof import('./treeChunk')>()),
      treeChunkRecovery: recover,
    }))

    // Act
    await import('./main')

    // Assert
    await vi.waitFor(() => {
      expect(recover).toHaveBeenCalledOnce()
    })
  })
})
