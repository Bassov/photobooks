import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadTree, loadTreePart } from './treeChunk'

describe('treeChunkRecovery', () => {
  const RELOAD_KEY = 'photobooks:stale-chunk-reload'

  async function fresh(): Promise<typeof import('./treeChunk')> {
    vi.resetModules()
    return import('./treeChunk')
  }

  afterEach(() => {
    vi.restoreAllMocks()
    window.sessionStorage.removeItem(RELOAD_KEY)
  })

  it('reloads once and stamps the time', async () => {
    const reload = vi
      .spyOn(window.location, 'reload')
      .mockImplementation(() => undefined)
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    const { treeChunkRecovery } = await fresh()

    await expect(treeChunkRecovery()).resolves.toBe('reloading')

    expect(reload).toHaveBeenCalledOnce()
    expect(window.sessionStorage.getItem(RELOAD_KEY)).toBe('1000000')
  })

  it('declines after a reload a moment ago', async () => {
    const reload = vi
      .spyOn(window.location, 'reload')
      .mockImplementation(() => undefined)
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    window.sessionStorage.setItem(RELOAD_KEY, '999000')
    const { treeChunkRecovery } = await fresh()

    await expect(treeChunkRecovery()).resolves.toBe('failed')

    expect(reload).not.toHaveBeenCalled()
  })
})

describe('loadTree', () => {
  const chunkError = new TypeError(
    'Failed to fetch dynamically imported module: /assets/x.js',
  )

  it('loads the tree without recovery when the chunk arrives', async () => {
    const load = vi.fn(() => Promise.resolve())
    const recover = vi.fn(() => Promise.resolve('reloading' as const))

    await loadTree(load, recover)

    expect(load).toHaveBeenCalledTimes(1)
    expect(recover).not.toHaveBeenCalled()
  })

  it('reloads once when the chunk is gone', async () => {
    const recover = vi.fn(() => Promise.resolve('reloading' as const))

    await expect(
      loadTree(() => Promise.reject(chunkError), recover),
    ).resolves.toBeUndefined()
    expect(recover).toHaveBeenCalledTimes(1)
  })

  it('rethrows the chunk error when the guard declines', async () => {
    const recover = vi.fn(() => Promise.resolve('failed' as const))

    await expect(
      loadTree(() => Promise.reject(chunkError), recover),
    ).rejects.toBe(chunkError)
  })

  it('rethrows other errors without recovery', async () => {
    const error = new Error('boom')
    const recover = vi.fn(() => Promise.resolve('reloading' as const))

    await expect(loadTree(() => Promise.reject(error), recover)).rejects.toBe(
      error,
    )
    expect(recover).not.toHaveBeenCalled()
  })
})

describe('loadTreePart', () => {
  const chunkError = new TypeError(
    'Failed to fetch dynamically imported module: /assets/part.js',
  )

  it('gives the part without recovery when the chunk arrives', async () => {
    const recover = vi.fn(() => Promise.resolve('reloading' as const))

    await expect(
      loadTreePart(() => Promise.resolve('part'), recover),
    ).resolves.toBe('part')
    expect(recover).not.toHaveBeenCalled()
  })

  it('never settles while the page reloads for a gone chunk', async () => {
    const recover = vi.fn(() => Promise.resolve('reloading' as const))
    const settled = vi.fn()

    void loadTreePart(() => Promise.reject(chunkError), recover).then(
      settled,
      settled,
    )
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(recover).toHaveBeenCalledTimes(1)
    expect(settled).not.toHaveBeenCalled()
  })

  it('rethrows the chunk error when the guard declines', async () => {
    const recover = vi.fn(() => Promise.resolve('failed' as const))

    await expect(
      loadTreePart(() => Promise.reject(chunkError), recover),
    ).rejects.toBe(chunkError)
  })

  it('rethrows other errors without recovery', async () => {
    const error = new Error('boom')
    const recover = vi.fn(() => Promise.resolve('reloading' as const))

    await expect(
      loadTreePart(() => Promise.reject(error), recover),
    ).rejects.toBe(error)
    expect(recover).not.toHaveBeenCalled()
  })
})
