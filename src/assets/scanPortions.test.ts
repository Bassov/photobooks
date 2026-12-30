import { afterEach, describe, expect, it, vi } from 'vitest'

import { INPUT_HOLD_MS, pageGesturePace } from '../lib/gesturePace'
import type { AssetDirectoryHandle } from './fsa/handles'
import { createMemoryAssetDirectory } from './fsa/memoryDirectory'
import { createFsaAssetSource } from './index'
import { isImportablePhotoPath } from './importablePhoto'
import {
  GESTURE_POST_MS,
  resetScanWorker,
  scanDirectoryInPortions,
  scanDirectoryInWorker,
} from './scanClient'
import {
  SCAN_PORTION_SIZE,
  SCAN_PORTION_WAIT_MS,
  walkAssetDirectory,
} from './scanWalk'
import type { ScannedEntry, WalkedEntry } from './types'

const paths = (list: readonly ScannedEntry[]) =>
  list.map((entry) => entry.relativePath)

/** A worker that answers a portioned walk the way `scan.worker.ts` does, in process. */
class PortionWorker {
  static fail: string | null = null
  private listeners = new Map<string, Set<(event: MessageEvent) => void>>()

  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    const set = this.listeners.get(type) ?? new Set()
    set.add(listener)
    this.listeners.set(type, set)
  }

  removeEventListener(type: string, listener: (event: MessageEvent) => void) {
    this.listeners.get(type)?.delete(listener)
  }

  private send(data: unknown) {
    for (const listener of [...(this.listeners.get('message') ?? [])]) {
      listener({ data } as MessageEvent)
    }
  }

  static resumed: string[] = []
  static asked: unknown[] = []
  private held = new Map<string, () => void>()

  postMessage(data: {
    id: string
    kind: string
    directory: AssetDirectoryHandle
  }) {
    const { id } = data
    PortionWorker.asked.push(data)
    if (data.kind === 'resume') {
      PortionWorker.resumed.push(id)
      this.held.get(id)?.()
      return
    }
    if (data.kind === 'gesture') {
      return
    }
    // another request's answers are not this one's
    this.send({ id: 'other', ok: true, first: true })
    void walkAssetDirectory(data.directory, '', {
      isFirst: isImportablePhotoPath,
      onFirst: () =>
        new Promise<void>((resolve) => {
          this.held.set(id, resolve)
          this.send({ id, ok: true, first: true })
        }),
      onPortion: (portion) => {
        this.send({
          id,
          ok: true,
          portion: portion.map(({ relativePath, byteSize, mtimeMs }) => ({
            relativePath,
            byteSize,
            mtimeMs,
          })),
        })
      },
    }).then(() => {
      this.send(
        PortionWorker.fail === null
          ? { id, ok: true, entries: [] }
          : { id, ok: false, error: PortionWorker.fail },
      )
    })
  }

  terminate() {
    this.listeners.clear()
  }
}

describe('isImportablePhotoPath', () => {
  it('takes JPEG, PNG and WebP names in any case, not hidden ones nor HEIC', () => {
    expect(
      [
        'a.jpg',
        'b.JPEG',
        'c.png',
        'd/e.webp',
        'f.heic',
        'g.HEIF',
        'h.tiff',
        'notes.txt',
        '._a.jpg',
        '.trash/a.jpg',
        'jpg',
        'a.jpg.txt',
      ].filter(isImportablePhotoPath),
    ).toEqual(['a.jpg', 'b.JPEG', 'c.png', 'd/e.webp'])
  })
})

describe('walkAssetDirectory hooks', () => {
  it('meets the first photo once, by name, before any file is read', async () => {
    const tree = createMemoryAssetDirectory()
    tree.putFile('notes.txt', new Uint8Array([1]), 1)
    tree.putFile('a.jpg', new Uint8Array([1]), 1)
    tree.putFile('b.jpg', new Uint8Array([1]), 1)
    const heard: string[] = []

    await walkAssetDirectory(tree.root, '', {
      isFirst: (path) => {
        heard.push(`is ${path}`)
        return isImportablePhotoPath(path)
      },
      onFirst: () => {
        heard.push('first')
      },
      onPortion: () => heard.push('portion'),
    })

    expect(heard.filter((h) => h === 'first')).toHaveLength(1)
    expect(heard.indexOf('first')).toBeLessThan(heard.indexOf('portion'))
    // once met, no later name is asked
    expect(heard.filter((h) => h.startsWith('is '))).toHaveLength(
      heard.indexOf('first'),
    )
  })

  it('the first photo’s promise holds the listing until it settles', async () => {
    const tree = createMemoryAssetDirectory()
    tree.putFile('a.jpg', new Uint8Array([1]), 1)
    tree.putFile('b.txt', new Uint8Array([1]), 1)
    tree.putFile('c.txt', new Uint8Array([1]), 1)
    let resume: () => void = () => undefined
    let settled = false
    const walked = walkAssetDirectory(tree.root, '', {
      isFirst: isImportablePhotoPath,
      onFirst: () =>
        new Promise<void>((resolve) => {
          resume = resolve
        }),
    })
    void walked.then(() => {
      settled = true
    })

    await new Promise((resolve) => {
      setTimeout(resolve, 20)
    })
    expect(settled).toBe(false)
    resume()
    expect(paths(await walked)).toEqual(['a.jpg', 'b.txt', 'c.txt'])
  })

  it('a folder with no photo never meets one', async () => {
    const tree = createMemoryAssetDirectory()
    tree.putFile('notes.txt', new Uint8Array([1]), 1)
    tree.putFile('.hidden.jpg', new Uint8Array([1]), 1)
    const onFirst = vi.fn()

    await walkAssetDirectory(tree.root, '', {
      isFirst: isImportablePhotoPath,
      onFirst,
    })

    expect(onFirst).not.toHaveBeenCalled()
  })

  it('hands the files over in the final order (by path) whatever order the listing and the reads end in, slow reads in portions', async () => {
    // listed out of order; `a.jpg` is read last and slowly, after the wait has passed for the others
    const delays: Record<string, number> = {
      'c.jpg': 0,
      'b.jpg': 0,
      'a.jpg': SCAN_PORTION_WAIT_MS + 20,
      'd.jpg': 2 * SCAN_PORTION_WAIT_MS + 40,
    }
    const file = (name: string) => ({
      kind: 'file' as const,
      getFile: () =>
        new Promise<File>((resolve) => {
          setTimeout(() => {
            resolve(new File(['x'], name))
          }, delays[name])
        }),
    })
    const listing = {
      kind: 'directory',
      getDirectoryHandle: () => Promise.reject(new Error('unused')),
      async *entries() {
        for (const name of ['c.jpg', 'b.jpg', 'a.jpg', 'd.jpg']) {
          await Promise.resolve()
          yield [name, file(name)] as const
        }
      },
    } as unknown as FileSystemDirectoryHandle
    const portions: string[][] = []

    const all = await walkAssetDirectory(listing, '', {
      onPortion: (portion) => portions.push(paths(portion)),
    })

    // b and c wait for a; d comes on its own
    expect(portions).toEqual([['a.jpg', 'b.jpg', 'c.jpg'], ['d.jpg']])
    expect(paths(all)).toEqual(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'])
  })

  it('a listing that fails ends the walk with its error', async () => {
    const broken = {
      kind: 'directory',
      getDirectoryHandle: () => Promise.reject(new Error('unused')),
      // eslint-disable-next-line require-yield -- the listing fails before its first entry
      async *entries() {
        await Promise.resolve()
        throw new DOMException('gone', 'NotAllowedError')
      },
    } as unknown as FileSystemDirectoryHandle

    await expect(walkAssetDirectory(broken)).rejects.toThrow('gone')
  })

  it('hands every walked file over once, in portions of at most the portion size, the rest at the end', async () => {
    const tree = createMemoryAssetDirectory()
    const count = SCAN_PORTION_SIZE + 5
    for (let i = 0; i < count; i += 1) {
      tree.putFile(`big/${String(i)}.jpg`, new Uint8Array([1]), 1)
    }
    tree.putFile('small/x.jpg', new Uint8Array([1]), 1)
    tree.putCorrupted('small/broken.jpg')
    const portions: WalkedEntry[][] = []

    const all = await walkAssetDirectory(tree.root, '', {
      onPortion: (portion) => portions.push(portion),
    })

    expect(portions.map((p) => p.length)).toEqual([SCAN_PORTION_SIZE, 6])
    expect(paths(portions.flat())).toEqual(paths(all))
    expect(all).toHaveLength(count + 1)
  })

  it('without hooks walks as before', async () => {
    const tree = createMemoryAssetDirectory()
    tree.putFile('b.jpg', new Uint8Array([1]), 1)
    tree.putFile('a.jpg', new Uint8Array([1]), 1)

    expect(paths(await walkAssetDirectory(tree.root))).toEqual([
      'a.jpg',
      'b.jpg',
    ])
  })
})

describe('scanDirectoryInPortions', () => {
  afterEach(() => {
    PortionWorker.fail = null
    PortionWorker.resumed = []
    PortionWorker.asked = []
    resetScanWorker()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('hands the worker’s first photo and portions over, then ends', async () => {
    vi.stubGlobal('Worker', PortionWorker)
    const tree = createMemoryAssetDirectory()
    tree.putFile('a.jpg', new Uint8Array([1]), 1)
    tree.putFile('notes.txt', new Uint8Array([1]), 1)
    const onFirst = vi.fn()
    const portions: ScannedEntry[][] = []

    await scanDirectoryInPortions(tree.root, {
      onFirst,
      onPortion: (portion) => portions.push(portion),
    })

    expect(onFirst).toHaveBeenCalledOnce()
    expect(paths(portions.flat()).sort()).toEqual(['a.jpg', 'notes.txt'])
    expect(PortionWorker.resumed).toHaveLength(1)
    expect(PortionWorker.asked[0]).toEqual(
      expect.objectContaining({ kind: 'directory', portions: true }),
    )
  })

  it('the page’s wheels and scrolls reach the walk while it runs, at most one message per post time; none once it ended', async () => {
    vi.stubGlobal('Worker', PortionWorker)
    let now = 1000
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now)
    try {
      const tree = createMemoryAssetDirectory()
      tree.putFile('a.jpg', new Uint8Array([1]), 1)
      let release: (() => void) | undefined
      const walked = scanDirectoryInPortions(tree.root, {
        onFirst: () =>
          new Promise<void>((resolve) => {
            release = resolve
          }),
      })
      // the walk waits at its first photo: it runs while the page scrolls
      await vi.waitFor(() => {
        expect(release).toBeDefined()
      })
      const gestures = () =>
        PortionWorker.asked.filter(
          (data) => (data as { kind: string }).kind === 'gesture',
        )

      window.dispatchEvent(new WheelEvent('wheel'))
      now += GESTURE_POST_MS - 1
      window.dispatchEvent(new WheelEvent('wheel'))
      now += 1
      document.body.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new PointerEvent('pointermove'))
      expect(gestures()).toEqual([
        { id: 'scan-1', kind: 'gesture' },
        { id: 'scan-1', kind: 'gesture' },
      ])
      // a press and a key right after a wheel still go, each with its longer hold
      window.dispatchEvent(new PointerEvent('pointerdown'))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z' }))
      expect(gestures().slice(2)).toEqual([
        { id: 'scan-1', kind: 'gesture', holdMs: INPUT_HOLD_MS },
        { id: 'scan-1', kind: 'gesture', holdMs: INPUT_HOLD_MS },
      ])
      // and do not let a wheel inside the post time through
      window.dispatchEvent(new WheelEvent('wheel'))
      expect(gestures()).toHaveLength(4)

      release?.()
      await walked
      now += GESTURE_POST_MS
      window.dispatchEvent(new WheelEvent('wheel'))
      window.dispatchEvent(new PointerEvent('pointerdown'))
      expect(gestures()).toHaveLength(4)
    } finally {
      clock.mockRestore()
    }
  })

  it('a directory scan that is not portioned hears no gesture', async () => {
    vi.stubGlobal('Worker', PortionWorker)
    const tree = createMemoryAssetDirectory()
    tree.putFile('a.jpg', new Uint8Array([1]), 1)
    let release: (() => void) | undefined
    const walked = scanDirectoryInPortions(tree.root, {
      onFirst: () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    })
    await vi.waitFor(() => {
      expect(release).toBeDefined()
    })
    // a plain scan runs beside the portioned one: only the portioned one hears the wheel
    const plain = scanDirectoryInWorker(tree.root)
    window.dispatchEvent(new WheelEvent('wheel'))
    expect(
      PortionWorker.asked.filter(
        (data) => (data as { kind: string }).kind === 'gesture',
      ),
    ).toHaveLength(1)
    release?.()
    await walked
    await plain
  })

  it('the walk goes on past its first photo once the caller’s promise settles, even a failed one', async () => {
    vi.stubGlobal('Worker', PortionWorker)
    const tree = createMemoryAssetDirectory()
    tree.putFile('a.jpg', new Uint8Array([1]), 1)
    tree.putFile('b.txt', new Uint8Array([1]), 1)
    let refuse: () => void = () => undefined
    let ended = false

    const walked = scanDirectoryInPortions(tree.root, {
      onFirst: () =>
        new Promise<void>((_resolve, reject) => {
          refuse = () => {
            reject(new Error('no book'))
          }
        }),
    }).then(() => {
      ended = true
    })
    await new Promise((resolve) => {
      setTimeout(resolve, 20)
    })
    expect(ended).toBe(false)
    expect(PortionWorker.resumed).toEqual([])
    refuse()
    await walked

    expect(ended).toBe(true)
    expect(PortionWorker.resumed).toHaveLength(1)
  })

  it('rejects when the worker’s walk fails', async () => {
    vi.stubGlobal('Worker', PortionWorker)
    PortionWorker.fail = 'gone'
    const tree = createMemoryAssetDirectory()
    tree.putFile('a.jpg', new Uint8Array([1]), 1)

    await expect(scanDirectoryInPortions(tree.root, {})).rejects.toThrow('gone')
  })

  it('walks in process with the same hooks when the handle cannot be posted', async () => {
    class CloneFailWorker {
      addEventListener() {
        // no-op
      }
      removeEventListener() {
        // no-op
      }
      postMessage() {
        throw new DOMException('clone', 'DataCloneError')
      }
      terminate() {
        // no-op
      }
    }
    vi.stubGlobal('Worker', CloneFailWorker)
    const tree = createMemoryAssetDirectory()
    tree.putFile('notes.txt', new Uint8Array([1]), 1)
    tree.putFile('a.png', new Uint8Array([1]), 1)
    const onFirst = vi.fn()
    const portions: ScannedEntry[][] = []
    // the page's own pace: a scroll as the walk takes its first name
    const pace = pageGesturePace()
    vi.spyOn(pace, 'held').mockReturnValueOnce(true).mockReturnValue(false)
    const calm = vi.spyOn(pace, 'calm').mockResolvedValue(undefined)

    await scanDirectoryInPortions(tree.root, {
      onFirst,
      onPortion: (portion) => portions.push(portion),
    })

    expect(onFirst).toHaveBeenCalledOnce()
    expect(paths(portions.flat()).sort()).toEqual(['a.png', 'notes.txt'])
    expect(calm).toHaveBeenCalledOnce()
  })

  it('other worker failures are not walked in process', async () => {
    class FailWorker {
      addEventListener() {
        // no-op
      }
      removeEventListener() {
        // no-op
      }
      postMessage() {
        throw new DOMException('nope', 'SecurityError')
      }
      terminate() {
        // no-op
      }
    }
    vi.stubGlobal('Worker', FailWorker)
    const tree = createMemoryAssetDirectory()
    tree.putFile('a.jpg', new Uint8Array([1]), 1)
    const onFirst = vi.fn()

    await expect(
      scanDirectoryInPortions(tree.root, { onFirst }),
    ).rejects.toThrow('nope')
    expect(onFirst).not.toHaveBeenCalled()
  })
})

describe('FsaAssetSource.scanRootInPortions', () => {
  afterEach(() => {
    PortionWorker.fail = null
    resetScanWorker()
    vi.unstubAllGlobals()
  })

  function source() {
    const tree = createMemoryAssetDirectory()
    tree.putFile('trip/a.jpg', new Uint8Array([1, 2]), 7)
    return createFsaAssetSource({ rootId: 'r', directory: tree.root })
  }

  it('hands the portions over as names, sizes and times', async () => {
    vi.stubGlobal('Worker', PortionWorker)
    const portions: ScannedEntry[][] = []
    const onFirst = vi.fn()

    const result = await source().scanRootInPortions('r', {
      onFirst,
      onPortion: (portion) => portions.push(portion),
    })

    expect(result).toEqual({ ok: true, value: undefined })
    expect(onFirst).toHaveBeenCalledOnce()
    expect(portions.flat()).toEqual([
      { relativePath: 'trip/a.jpg', byteSize: 2, mtimeMs: 7 },
    ])
  })

  it('without hooks of its own still walks', async () => {
    vi.stubGlobal('Worker', PortionWorker)

    await expect(source().scanRootInPortions('r', {})).resolves.toEqual({
      ok: true,
      value: undefined,
    })
  })

  it('a failed walk is corrupted; another root is not found; no access asks for it', async () => {
    vi.stubGlobal('Worker', PortionWorker)
    PortionWorker.fail = 'gone'
    const fsa = source()

    await expect(fsa.scanRootInPortions('r', {})).resolves.toEqual({
      ok: false,
      code: 'corrupted',
    })
    await expect(fsa.scanRootInPortions('x', {})).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    fsa.setPermissionRequired(true)
    await expect(fsa.scanRootInPortions('r', {})).resolves.toEqual({
      ok: false,
      code: 'permission-required',
    })
  })
})
