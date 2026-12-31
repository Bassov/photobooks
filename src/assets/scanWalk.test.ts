import { afterEach, describe, expect, it, vi } from 'vitest'

import { createMemoryAssetDirectory } from './fsa/memoryDirectory'
import {
  finalizeMemoryScanEntries,
  SCAN_GET_FILE_CONCURRENCY,
  SCAN_PORTION_WAIT_MS,
  walkAssetDirectory,
} from './scanWalk'

/** Counts concurrent `getFile()` calls; each settles after a macrotask. */
function createInFlightProbe(): {
  slow: (getFile: () => Promise<File>) => Promise<File>
  peak: () => number
} {
  let inFlight = 0
  let peak = 0
  return {
    slow: async (getFile) => {
      inFlight += 1
      peak = Math.max(peak, inFlight)
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 1)
      })
      inFlight -= 1
      return getFile()
    },
    peak: () => peak,
  }
}

function browserFileHandle(getFile: () => Promise<File>) {
  return { kind: 'file' as const, getFile }
}

function browserDirectory(
  children: readonly (readonly [string, unknown])[],
): FileSystemDirectoryHandle {
  return {
    kind: 'directory',
    getDirectoryHandle: () => Promise.reject(new Error('unused')),
    async *entries() {
      for (const child of children) {
        await Promise.resolve()
        yield child
      }
    },
  } as unknown as FileSystemDirectoryHandle
}

function namedFileHandle(name: string, getFile: () => Promise<File>) {
  return { kind: 'file' as const, name, getFile }
}

/** A browser folder without `entries()`: it lists through `values()` only. */
function valuesDirectory(
  name: string,
  children: readonly { name: string }[],
): FileSystemDirectoryHandle {
  return {
    kind: 'directory',
    name,
    getDirectoryHandle: () => Promise.reject(new Error('unused')),
    async *values() {
      for (const child of children) {
        await Promise.resolve()
        yield child
      }
    },
  } as unknown as FileSystemDirectoryHandle
}

/** A browser folder that logs `list <path>` as it hands each child over. */
function loggedDirectory(
  events: string[],
  prefix: string,
  children: readonly (readonly [string, unknown])[],
): FileSystemDirectoryHandle {
  return {
    kind: 'directory',
    getDirectoryHandle: () => Promise.reject(new Error('unused')),
    async *entries() {
      for (const child of children) {
        await Promise.resolve()
        events.push(`list ${prefix}${child[0]}`)
        yield child
      }
    },
  } as unknown as FileSystemDirectoryHandle
}

describe('scanWalk', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('walks nested directories, keeps the live File and skips unreadable files', async () => {
    const tree = createMemoryAssetDirectory()
    tree.putFile('root.jpg', new Uint8Array([1]), 1)
    tree.putFile('album/nested.jpg', new Uint8Array([1, 2, 3]), 2)
    tree.putCorrupted('broken.jpg')

    const entries = await walkAssetDirectory(tree.root)

    expect(entries).toEqual([
      {
        relativePath: 'album/nested.jpg',
        byteSize: 3,
        mtimeMs: 2,
        file: expect.any(File),
      },
      {
        relativePath: 'root.jpg',
        byteSize: 1,
        mtimeMs: 1,
        file: expect.any(File),
      },
    ])
    expect(entries.map((entry) => entry.file.name)).toEqual([
      'nested.jpg',
      'root.jpg',
    ])
  })

  it('runs memory-handle getFile with bounded parallelism per directory', async () => {
    const tree = createMemoryAssetDirectory()
    for (let i = 0; i < 40; i += 1) {
      tree.putFile(`f-${String(i)}.jpg`, new Uint8Array([i]), i)
    }
    const sample = await tree.root.getFile('f-0.jpg')
    const proto = Object.getPrototypeOf(sample) as {
      getFile: () => Promise<File>
    }
    const realGetFile = proto.getFile
    const probe = createInFlightProbe()
    vi.spyOn(proto, 'getFile').mockImplementation(function (this: unknown) {
      return probe.slow(() => realGetFile.call(this))
    })

    const entries = await walkAssetDirectory(tree.root)

    expect(SCAN_GET_FILE_CONCURRENCY).toBe(16)
    expect(probe.peak()).toBe(SCAN_GET_FILE_CONCURRENCY)
    expect(entries).toHaveLength(40)
  })

  it('walks browser handles with bounded parallel getFile and nested dirs', async () => {
    const probe = createInFlightProbe()
    const files = Array.from(
      { length: 20 },
      (_, i) =>
        new File([new Uint8Array(i + 1)], `b-${String(i)}.jpg`, {
          lastModified: 100 + i,
        }),
    )
    const deep = new File([new Uint8Array(2)], 'deep.jpg', { lastModified: 5 })
    const root = browserDirectory([
      ...files.map(
        (file) =>
          [
            file.name,
            browserFileHandle(() => probe.slow(() => Promise.resolve(file))),
          ] as const,
      ),
      [
        'sub',
        browserDirectory([
          ['deep.jpg', browserFileHandle(() => Promise.resolve(deep))],
        ]),
      ],
      [
        'broken.jpg',
        browserFileHandle(() =>
          Promise.reject(new DOMException('gone', 'NotFoundError')),
        ),
      ],
    ])

    const entries = await walkAssetDirectory(root)

    expect(probe.peak()).toBe(SCAN_GET_FILE_CONCURRENCY)
    expect(entries).toHaveLength(21)
    expect(
      entries.find((entry) => entry.relativePath === 'sub/deep.jpg'),
    ).toEqual({
      relativePath: 'sub/deep.jpg',
      byteSize: 2,
      mtimeMs: 5,
      file: deep,
    })
    expect(entries.find((entry) => entry.relativePath === 'b-3.jpg')).toEqual({
      relativePath: 'b-3.jpg',
      byteSize: 4,
      mtimeMs: 103,
      file: files[3],
    })
  })

  it('a heard walk lists nested browser folders, also those listed by values() only, and asks a first photo without onFirst', async () => {
    const deep = new File([new Uint8Array(2)], 'deep.jpg', { lastModified: 5 })
    const top = new File([new Uint8Array(1)], 'a.jpg', { lastModified: 1 })
    const root = valuesDirectory('', [
      valuesDirectory('sub', [
        namedFileHandle('deep.jpg', () => Promise.resolve(deep)),
      ]),
      namedFileHandle('a.jpg', () => Promise.resolve(top)),
    ])
    const asked: string[] = []
    const portions: string[][] = []

    const entries = await walkAssetDirectory(root, '', {
      isFirst: (path) => {
        asked.push(path)
        return true
      },
      onPortion: (portion) =>
        portions.push(portion.map((entry) => entry.relativePath)),
    })

    expect(asked).toEqual(['sub/deep.jpg'])
    expect(entries).toEqual([
      { relativePath: 'a.jpg', byteSize: 1, mtimeMs: 1, file: top },
      { relativePath: 'sub/deep.jpg', byteSize: 2, mtimeMs: 5, file: deep },
    ])
    expect(portions.flat()).toEqual(['a.jpg', 'sub/deep.jpg'])
  })

  it('a walk nobody hears lists nested browser folders listed by values() only', async () => {
    const deep = new File([new Uint8Array(2)], 'deep.jpg', { lastModified: 5 })
    const root = valuesDirectory('', [
      valuesDirectory('sub', [
        namedFileHandle('deep.jpg', () => Promise.resolve(deep)),
      ]),
    ])

    expect(await walkAssetDirectory(root)).toEqual([
      { relativePath: 'sub/deep.jpg', byteSize: 2, mtimeMs: 5, file: deep },
    ])
  })

  it('a walk nobody hears reads a folder’s files before the listing goes on; a heard one lists first', async () => {
    const events: string[] = []
    const logged = (path: string) =>
      browserFileHandle(() => {
        events.push(`read ${path}`)
        return Promise.resolve(new File(['x'], path))
      })
    const tree = () =>
      loggedDirectory(events, '', [
        [
          'sub',
          loggedDirectory(events, 'sub/', [['a.jpg', logged('sub/a.jpg')]]),
        ],
        ['x.jpg', logged('x.jpg')],
      ])

    await walkAssetDirectory(tree())
    const whole = events.splice(0)
    await walkAssetDirectory(tree(), '', { onPortion: () => undefined })

    expect(whole).toEqual([
      'list sub',
      'list sub/a.jpg',
      'read sub/a.jpg',
      'list x.jpg',
      'read x.jpg',
    ])
    expect(events).toEqual([
      'list sub',
      'list sub/a.jpg',
      'list x.jpg',
      'read sub/a.jpg',
      'read x.jpg',
    ])
  })

  it('a heard walk keeps still at a held pace: a name is not listed, a file not read, until it is calm', async () => {
    const events: string[] = []
    const logged = (path: string) =>
      browserFileHandle(() => {
        events.push(`read ${path}`)
        return Promise.resolve(new File(['x'], path))
      })
    const root = loggedDirectory(events, '', [
      [
        'sub',
        loggedDirectory(events, 'sub/', [['a.jpg', logged('sub/a.jpg')]]),
      ],
      ['x.jpg', logged('x.jpg')],
    ])
    // held at the first name taken and at the first file read (asks 1 and 3)
    let asks = 0
    const pace = {
      held: () => {
        asks += 1
        return asks === 1 || asks === 3
      },
      calm: () => {
        events.push('calm')
        return Promise.resolve()
      },
    }

    const entries = await walkAssetDirectory(root, '', {
      onPortion: () => undefined,
      pace,
    })

    expect(events).toEqual([
      'list sub',
      'list sub/a.jpg',
      'calm',
      'list x.jpg',
      // the lane held at sub/a.jpg waits; the next lane reads on
      'calm',
      'read x.jpg',
      'read sub/a.jpg',
    ])
    expect(asks).toBe(4)
    expect(entries.map((entry) => entry.relativePath)).toEqual([
      'sub/a.jpg',
      'x.jpg',
    ])
  })

  it('a freshly loaded walk sorts what a browser folder lists out of order', async () => {
    vi.resetModules()
    const fresh = await import('./scanWalk')
    const root = browserDirectory(
      ['c.jpg', 'a.jpg', 'b.jpg'].map(
        (name) =>
          [
            name,
            browserFileHandle(() => Promise.resolve(new File(['x'], name))),
          ] as const,
      ),
    )

    const whole = await fresh.walkAssetDirectory(root)
    const heard = await fresh.walkAssetDirectory(root, '', {
      onPortion: () => undefined,
    })

    expect(whole.map((entry) => entry.relativePath)).toEqual([
      'a.jpg',
      'b.jpg',
      'c.jpg',
    ])
    expect(heard.map((entry) => entry.relativePath)).toEqual([
      'a.jpg',
      'b.jpg',
      'c.jpg',
    ])
  })

  it('hands a portion over once exactly the portion wait has passed', async () => {
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    const root = browserDirectory([
      [
        'a.jpg',
        browserFileHandle(() => {
          now = SCAN_PORTION_WAIT_MS
          return Promise.resolve(new File(['x'], 'a.jpg'))
        }),
      ],
      [
        'b.jpg',
        browserFileHandle(
          () =>
            new Promise<File>((resolve) => {
              setTimeout(() => {
                resolve(new File(['x'], 'b.jpg'))
              }, 0)
            }),
        ),
      ],
    ])
    const portions: string[][] = []

    await walkAssetDirectory(root, '', {
      onPortion: (portion) =>
        portions.push(portion.map((entry) => entry.relativePath)),
    })

    expect(portions).toEqual([['a.jpg'], ['b.jpg']])
  })

  it('sorts memory file tables by relative path', () => {
    expect(
      finalizeMemoryScanEntries([
        { relativePath: 'b.jpg', byteSize: 2, mtimeMs: 2 },
        { relativePath: 'a.jpg', byteSize: 1, mtimeMs: 1 },
      ]),
    ).toEqual([
      { relativePath: 'a.jpg', byteSize: 1, mtimeMs: 1 },
      { relativePath: 'b.jpg', byteSize: 2, mtimeMs: 2 },
    ])
  })
})
