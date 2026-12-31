import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'

vi.mock('./scanWalk', () => ({
  walkAssetDirectory: vi.fn(),
  finalizeMemoryScanEntries: vi.fn(),
}))

import { GESTURE_HOLD_MAX_MS, GESTURE_QUIET_MS } from '../lib/gesturePace'
import { createMemoryAssetDirectory } from './fsa/memoryDirectory'
import { finalizeMemoryScanEntries, walkAssetDirectory } from './scanWalk'

describe('scan.worker shell', () => {
  afterEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    Reflect.deleteProperty(globalThis, 'onmessage')
  })

  it('posts directory walk entries on success', async () => {
    const entries = [
      {
        relativePath: 'a.jpg',
        byteSize: 1,
        mtimeMs: 1,
        file: new File([new Uint8Array(1)], 'a.jpg'),
      },
    ]
    vi.mocked(walkAssetDirectory).mockResolvedValue(entries)

    const postMessage = vi.fn()
    Object.defineProperty(globalThis, 'postMessage', {
      configurable: true,
      value: postMessage,
    })

    await import('./scan.worker')
    const handler = (
      globalThis as typeof globalThis & {
        onmessage: ((event: MessageEvent) => void) | null
      }
    ).onmessage
    expect(handler).toBeTypeOf('function')

    const tree = createMemoryAssetDirectory()
    handler?.({
      data: { id: 'd1', kind: 'directory', directory: tree.root },
    } as MessageEvent)

    await vi.waitFor(() => {
      expect(postMessage).toHaveBeenCalledOnce()
    })
    expect(postMessage).toHaveBeenCalledWith({
      id: 'd1',
      ok: true,
      entries,
    })
  })

  it('posts memory-file finalize entries on success', async () => {
    const files = [
      { relativePath: 'b.jpg', byteSize: 2, mtimeMs: 2 },
      { relativePath: 'a.jpg', byteSize: 1, mtimeMs: 1 },
    ]
    const sorted = [
      { relativePath: 'a.jpg', byteSize: 1, mtimeMs: 1 },
      { relativePath: 'b.jpg', byteSize: 2, mtimeMs: 2 },
    ]
    vi.mocked(finalizeMemoryScanEntries).mockReturnValue(sorted)

    const postMessage = vi.fn()
    Object.defineProperty(globalThis, 'postMessage', {
      configurable: true,
      value: postMessage,
    })

    await import('./scan.worker')
    const handler = (
      globalThis as typeof globalThis & {
        onmessage: ((event: MessageEvent) => void) | null
      }
    ).onmessage

    handler?.({
      data: { id: 'm1', kind: 'memory-files', files },
    } as MessageEvent)

    await vi.waitFor(() => {
      expect(postMessage).toHaveBeenCalledOnce()
    })
    expect(finalizeMemoryScanEntries).toHaveBeenCalledWith(files)
    expect(postMessage).toHaveBeenCalledWith({
      id: 'm1',
      ok: true,
      entries: sorted,
    })
  })

  it('posts Error message when walk throws', async () => {
    vi.mocked(walkAssetDirectory).mockRejectedValue(new Error('walk failed'))

    const postMessage = vi.fn()
    Object.defineProperty(globalThis, 'postMessage', {
      configurable: true,
      value: postMessage,
    })

    await import('./scan.worker')
    const handler = (
      globalThis as typeof globalThis & {
        onmessage: ((event: MessageEvent) => void) | null
      }
    ).onmessage

    const tree = createMemoryAssetDirectory()
    handler?.({
      data: { id: 'e1', kind: 'directory', directory: tree.root },
    } as MessageEvent)

    await vi.waitFor(() => {
      expect(postMessage).toHaveBeenCalledOnce()
    })
    expect(postMessage).toHaveBeenCalledWith({
      id: 'e1',
      ok: false,
      error: 'walk failed',
    })
  })

  it('posts fallback message when walk throws a non-Error', async () => {
    vi.mocked(walkAssetDirectory).mockRejectedValue('boom')

    const postMessage = vi.fn()
    Object.defineProperty(globalThis, 'postMessage', {
      configurable: true,
      value: postMessage,
    })

    await import('./scan.worker')
    const handler = (
      globalThis as typeof globalThis & {
        onmessage: ((event: MessageEvent) => void) | null
      }
    ).onmessage

    const tree = createMemoryAssetDirectory()
    handler?.({
      data: { id: 'e2', kind: 'directory', directory: tree.root },
    } as MessageEvent)

    await vi.waitFor(() => {
      expect(postMessage).toHaveBeenCalledOnce()
    })
    expect(postMessage).toHaveBeenCalledWith({
      id: 'e2',
      ok: false,
      error: 'Scan worker failed',
    })
  })

  it('a portioned walk posts its first photo and portions, then an empty list', async () => {
    const entry = {
      relativePath: 'a.jpg',
      byteSize: 1,
      mtimeMs: 1,
      file: new File([new Uint8Array(1)], 'a.jpg'),
    }
    let asked: ((path: string) => boolean) | undefined
    vi.mocked(walkAssetDirectory).mockImplementation(
      async (_directory, _prefix, hooks) => {
        asked = hooks?.isFirst
        // the listing waits at its first photo until the page resumes it
        await hooks?.onFirst?.()
        hooks?.onPortion?.([entry])
        return [entry]
      },
    )
    const postMessage = vi.fn()
    Object.defineProperty(globalThis, 'postMessage', {
      configurable: true,
      value: postMessage,
    })

    await import('./scan.worker')
    const handler = (
      globalThis as typeof globalThis & {
        onmessage: ((event: MessageEvent) => void) | null
      }
    ).onmessage
    const tree = createMemoryAssetDirectory()
    handler?.({
      data: {
        id: 'p1',
        kind: 'directory',
        directory: tree.root,
        portions: true,
      },
    } as MessageEvent)

    await vi.waitFor(() => {
      expect(postMessage).toHaveBeenCalledOnce()
    })
    await new Promise((resolve) => {
      setTimeout(resolve, 10)
    })
    expect(postMessage).toHaveBeenCalledOnce()
    handler?.({ data: { id: 'other', kind: 'resume' } } as MessageEvent)
    handler?.({ data: { id: 'p1', kind: 'resume' } } as MessageEvent)

    await vi.waitFor(() => {
      expect(postMessage).toHaveBeenCalledTimes(3)
    })
    expect(postMessage.mock.calls.map((call) => call[0] as unknown)).toEqual([
      { id: 'p1', ok: true, first: true },
      // the portion carries the `File` the walk read: the page looks no path up again
      {
        id: 'p1',
        ok: true,
        portion: [
          {
            relativePath: 'a.jpg',
            byteSize: 1,
            mtimeMs: 1,
            file: expect.any(File) as unknown,
          },
        ],
      },
      { id: 'p1', ok: true, entries: [] },
    ])
    expect(asked?.('a.jpg')).toBe(true)
    expect(asked?.('notes.txt')).toBe(false)
  })

  it('a gesture message holds a portioned walk’s pace for the quiet time, and answers nothing', async () => {
    let now = 5000
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now)
    onTestFinished(() => {
      clock.mockRestore()
    })
    let pace: { held: () => boolean } | undefined
    vi.mocked(walkAssetDirectory).mockImplementation(
      (_directory, _prefix, hooks) => {
        pace = hooks?.pace
        return Promise.resolve([])
      },
    )
    const postMessage = vi.fn()
    Object.defineProperty(globalThis, 'postMessage', {
      configurable: true,
      value: postMessage,
    })

    await import('./scan.worker')
    const handler = (
      globalThis as typeof globalThis & {
        onmessage: ((event: MessageEvent) => void) | null
      }
    ).onmessage
    const tree = createMemoryAssetDirectory()
    handler?.({
      data: {
        id: 'g1',
        kind: 'directory',
        directory: tree.root,
        portions: true,
      },
    } as MessageEvent)
    await vi.waitFor(() => {
      expect(postMessage).toHaveBeenCalledOnce()
    })
    expect(pace?.held()).toBe(false)

    handler?.({ data: { id: 'g1', kind: 'gesture' } } as MessageEvent)
    expect(pace?.held()).toBe(true)
    now += GESTURE_QUIET_MS
    expect(pace?.held()).toBe(false)
    expect(postMessage).toHaveBeenCalledOnce()

    // a press's hold comes with its length
    handler?.({
      data: { id: 'g1', kind: 'gesture', holdMs: 400 },
    } as MessageEvent)
    now += 399
    expect(pace?.held()).toBe(true)
    now += 1
    expect(pace?.held()).toBe(false)
    // never longer than the longest hold; a hold that is no number is the quiet time
    handler?.({
      data: { id: 'g1', kind: 'gesture', holdMs: 60_000 },
    } as MessageEvent)
    now += GESTURE_HOLD_MAX_MS - 1
    expect(pace?.held()).toBe(true)
    now += 1
    expect(pace?.held()).toBe(false)
    for (const holdMs of ['900', 0, -5]) {
      handler?.({
        data: { id: 'g1', kind: 'gesture', holdMs },
      } as unknown as MessageEvent)
      now += GESTURE_QUIET_MS - 1
      expect(pace?.held()).toBe(true)
      now += 1
      expect(pace?.held()).toBe(false)
    }
    expect(postMessage).toHaveBeenCalledOnce()
  })
})
