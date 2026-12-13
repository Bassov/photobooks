import { afterEach, describe, expect, it, vi } from 'vitest'
import { measureDerivedCacheBytes, yieldToBackground } from './opfsUsage'

describe('yieldToBackground', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('posts a background task when scheduler.postTask exists', async () => {
    const postTask = vi.fn(() => Promise.resolve())
    vi.stubGlobal('scheduler', { postTask })

    await yieldToBackground()

    expect(postTask).toHaveBeenCalledWith(expect.any(Function), {
      priority: 'background',
    })
  })

  it.each([
    ['no scheduler', undefined],
    ['a null scheduler', null],
    ['a non-object scheduler', 1],
    ['a scheduler without postTask', {}],
    ['a non-function postTask', { postTask: 'later' }],
  ])('falls back to a 0 ms timer with %s', async (_label, scheduler) => {
    vi.useFakeTimers()
    vi.stubGlobal('scheduler', scheduler)
    let resolved = false

    const pending = yieldToBackground().then(() => {
      resolved = true
    })
    await Promise.resolve()
    expect(resolved).toBe(false)
    await vi.advanceTimersByTimeAsync(0)
    await pending

    expect(resolved).toBe(true)
  })
})

function fakeDir(
  entries: readonly { kind: 'file' | 'directory'; size: number }[],
): FileSystemDirectoryHandle {
  const handles = entries.map((entry) => ({
    kind: entry.kind,
    getFile: () => Promise.resolve({ size: entry.size }),
  }))
  return {
    values: () => ({
      [Symbol.asyncIterator]: () => {
        let index = 0
        return {
          next: () =>
            Promise.resolve(
              index < handles.length
                ? { done: false, value: handles[index++] }
                : { done: true, value: undefined },
            ),
        }
      },
    }),
  } as unknown as FileSystemDirectoryHandle
}

describe('measureDerivedCacheBytes', () => {
  it('sums file sizes and ignores subdirectories', async () => {
    const root = fakeDir([
      { kind: 'file', size: 100 },
      { kind: 'directory', size: 999 },
      { kind: 'file', size: 24 },
    ])
    expect(await measureDerivedCacheBytes({ root })).toBe(124)
  })

  it('is 0 for an empty cache', async () => {
    expect(await measureDerivedCacheBytes({ root: fakeDir([]) })).toBe(0)
  })

  it('opens the OPFS derived-cache root (creating it) by default', async () => {
    const root = fakeDir([{ kind: 'file', size: 7 }])
    const getDirectoryHandle = vi.fn(() => Promise.resolve(root))
    vi.stubGlobal('navigator', {
      storage: { getDirectory: () => Promise.resolve({ getDirectoryHandle }) },
    })
    expect(await measureDerivedCacheBytes()).toBe(7)
    expect(getDirectoryHandle).toHaveBeenCalledWith('photobooks-derived', {
      create: true,
    })
    vi.unstubAllGlobals()
  })

  it('is null without OPFS support', async () => {
    vi.stubGlobal('navigator', { storage: {} })
    expect(await measureDerivedCacheBytes()).toBeNull()
    vi.unstubAllGlobals()
  })

  it('is null when the directory cannot be read', async () => {
    const root = {
      values: () => {
        throw new Error('denied')
      },
    } as unknown as FileSystemDirectoryHandle
    expect(await measureDerivedCacheBytes({ root })).toBeNull()
  })
})
