import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  chooseUiTree,
  loadTreePart,
  loadUiTree,
  UI_TREE_KEY,
  windowUiTreeStorage,
  type UiTreeStorage,
} from './uiTree'

function memoryStorage(initial: string | null = null): UiTreeStorage & {
  value: () => string | null
} {
  let stored = initial
  return {
    getItem: (key) => (key === UI_TREE_KEY ? stored : null),
    setItem: (key, value) => {
      if (key === UI_TREE_KEY) {
        stored = value
      }
    },
    value: () => stored,
  }
}

const throwing: UiTreeStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('chooseUiTree', () => {
  it.each([
    ['?ui=polka', null, 'polka', 'polka'],
    ['?ui=old', 'polka', 'old', 'old'],
    ['?ui=polka&testLibrary', 'old', 'polka', 'polka'],
    ['?fixture=painter&ui=old', null, 'old', 'old'],
    ['', 'polka', 'polka', 'polka'],
    ['', 'old', 'old', 'old'],
    ['', null, 'old', null],
    ['', 'nonsense', 'old', 'nonsense'],
    ['?ui=nonsense', 'polka', 'polka', 'polka'],
    ['?ui=nonsense', null, 'old', null],
    ['?ui=POLKA', null, 'old', null],
    ['?ui=nonsense&ui=polka', null, 'old', null],
    ['?ui=old&ui=polka', 'polka', 'old', 'old'],
  ] as const)(
    'search %j with stored %j → %s (stored after: %j)',
    (search, stored, tree, after) => {
      const storage = memoryStorage(stored)

      expect(chooseUiTree(search, storage)).toBe(tree)
      expect(storage.value()).toBe(after)
    },
  )

  it('lets the address alone decide when storage throws', () => {
    expect(chooseUiTree('?ui=polka', throwing)).toBe('polka')
    expect(chooseUiTree('?ui=old', throwing)).toBe('old')
    expect(chooseUiTree('', throwing)).toBe('old')
  })
})

describe('windowUiTreeStorage', () => {
  it('reads and writes localStorage', () => {
    window.localStorage.removeItem(UI_TREE_KEY)
    const storage = windowUiTreeStorage()

    storage.setItem(UI_TREE_KEY, 'polka')

    expect(storage.getItem(UI_TREE_KEY)).toBe('polka')
    expect(window.localStorage.getItem(UI_TREE_KEY)).toBe('polka')
    window.localStorage.removeItem(UI_TREE_KEY)
  })
})

describe('treeChunkRecovery', () => {
  const RELOAD_KEY = 'photobooks:stale-chunk-reload'

  async function fresh(): Promise<typeof import('./uiTree')> {
    vi.resetModules()
    return import('./uiTree')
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

describe('loadUiTree', () => {
  const chunkError = new TypeError(
    'Failed to fetch dynamically imported module: /assets/x.js',
  )

  it('loads the tree without recovery when the chunk arrives', async () => {
    const load = vi.fn(() => Promise.resolve())
    const recover = vi.fn(() => Promise.resolve('reloading' as const))

    await loadUiTree(load, recover)

    expect(load).toHaveBeenCalledTimes(1)
    expect(recover).not.toHaveBeenCalled()
  })

  it('reloads once when the chunk is gone', async () => {
    const recover = vi.fn(() => Promise.resolve('reloading' as const))

    await expect(
      loadUiTree(() => Promise.reject(chunkError), recover),
    ).resolves.toBeUndefined()
    expect(recover).toHaveBeenCalledTimes(1)
  })

  it('rethrows the chunk error when the guard declines', async () => {
    const recover = vi.fn(() => Promise.resolve('failed' as const))

    await expect(
      loadUiTree(() => Promise.reject(chunkError), recover),
    ).rejects.toBe(chunkError)
  })

  it('rethrows other errors without recovery', async () => {
    const error = new Error('boom')
    const recover = vi.fn(() => Promise.resolve('reloading' as const))

    await expect(loadUiTree(() => Promise.reject(error), recover)).rejects.toBe(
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
