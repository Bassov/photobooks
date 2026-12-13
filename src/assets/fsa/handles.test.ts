import { describe, expect, it, vi } from 'vitest'
import {
  type AssetDirectoryHandle,
  type AssetFileHandle,
  fromFileSystemDirectoryHandle,
  isBrowserDirectoryHandle,
} from './handles'

interface FakeFile {
  kind: 'file'
  name: string
  getFile: () => Promise<File>
}

interface FakeDir {
  kind: 'directory'
  name: string
  getDirectoryHandle: ReturnType<typeof vi.fn>
  getFileHandle: ReturnType<typeof vi.fn>
  entries?: () => AsyncIterableIterator<[string, FakeDir | FakeFile]>
  values: () => AsyncIterableIterator<FakeDir | FakeFile>
}

function fakeFile(name: string, text: string): FakeFile {
  const file = new File([text], name)
  return { kind: 'file', name, getFile: () => Promise.resolve(file) }
}

async function* iterate<T>(items: T[]): AsyncIterableIterator<T> {
  for (const item of items) {
    yield await Promise.resolve(item)
  }
}

function fakeDir(
  name: string,
  children: (FakeDir | FakeFile)[],
  options: { withEntries: boolean },
): FakeDir {
  const dir: FakeDir = {
    kind: 'directory',
    name,
    getDirectoryHandle: vi.fn((child: string) =>
      Promise.resolve(children.find((entry) => entry.name === child)),
    ),
    getFileHandle: vi.fn((child: string) =>
      Promise.resolve(children.find((entry) => entry.name === child)),
    ),
    values: () => iterate(children),
  }
  if (options.withEntries) {
    // Keys differ from `.name` so the test can tell which iterator was used.
    dir.entries = () =>
      iterate(
        children.map((entry): [string, FakeDir | FakeFile] => [
          `entry:${entry.name}`,
          entry,
        ]),
      )
  }
  return dir
}

function wrap(dir: FakeDir): AssetDirectoryHandle {
  return fromFileSystemDirectoryHandle(
    dir as unknown as FileSystemDirectoryHandle,
  )
}

async function collect(
  handle: AssetDirectoryHandle,
): Promise<[string, AssetDirectoryHandle | AssetFileHandle][]> {
  const out: [string, AssetDirectoryHandle | AssetFileHandle][] = []
  for await (const entry of handle.entries()) {
    out.push(entry)
  }
  return out
}

function handleAt(
  listed: [string, AssetDirectoryHandle | AssetFileHandle][],
  index: number,
): AssetDirectoryHandle | AssetFileHandle {
  const entry = listed[index]
  if (entry === undefined) {
    throw new Error(`no entry at ${String(index)}`)
  }
  return entry[1]
}

async function readText(handle: AssetFileHandle): Promise<string> {
  return (await handle.getFile()).text()
}

describe('fromFileSystemDirectoryHandle', () => {
  it('passes create only when the caller sets it', async () => {
    const sub = fakeDir('sub', [], { withEntries: true })
    const file = fakeFile('a.jpg', 'A')
    const root = fakeDir('root', [sub, file], { withEntries: true })
    const handle = wrap(root)

    await handle.getDirectory('sub')
    await handle.getDirectory('sub', {})
    await handle.getDirectory('sub', { create: true })
    await handle.getDirectory('sub', { create: false })
    expect(root.getDirectoryHandle.mock.calls).toEqual([
      ['sub', undefined],
      ['sub', undefined],
      ['sub', { create: true }],
      ['sub', { create: false }],
    ])

    await handle.getFile('a.jpg')
    await handle.getFile('a.jpg', {})
    await handle.getFile('a.jpg', { create: true })
    await handle.getFile('a.jpg', { create: false })
    expect(root.getFileHandle.mock.calls).toEqual([
      ['a.jpg', undefined],
      ['a.jpg', undefined],
      ['a.jpg', { create: true }],
      ['a.jpg', { create: false }],
    ])
  })

  it('reads files and nested directories through the wrapped handle', async () => {
    const inner = fakeFile('b.jpg', 'B')
    const sub = fakeDir('sub', [inner], { withEntries: true })
    const root = fakeDir('root', [sub, fakeFile('a.jpg', 'A')], {
      withEntries: true,
    })
    const handle = wrap(root)

    expect(await readText(await handle.getFile('a.jpg'))).toBe('A')
    const nested = await handle.getDirectory('sub')
    expect(await readText(await nested.getFile('b.jpg'))).toBe('B')
    expect(sub.getFileHandle).toHaveBeenCalledWith('b.jpg', undefined)
  })

  it('lists with entries() when present and wraps directories and files', async () => {
    const sub = fakeDir('sub', [fakeFile('b.jpg', 'B')], {
      withEntries: true,
    })
    const root = fakeDir('root', [sub, fakeFile('a.jpg', 'A')], {
      withEntries: true,
    })

    const listed = await collect(wrap(root))
    expect(listed.map(([name]) => name)).toEqual(['entry:sub', 'entry:a.jpg'])

    const dirEntry = handleAt(listed, 0)
    expect('getDirectory' in dirEntry).toBe(true)
    const nested = await collect(dirEntry as AssetDirectoryHandle)
    expect(nested.map(([name]) => name)).toEqual(['entry:b.jpg'])

    const fileEntry = handleAt(listed, 1)
    expect('getDirectory' in fileEntry).toBe(false)
    expect(await readText(fileEntry as AssetFileHandle)).toBe('A')
  })

  it('falls back to values() and uses each entry name', async () => {
    const sub = fakeDir('sub', [fakeFile('b.jpg', 'B')], {
      withEntries: false,
    })
    const root = fakeDir('root', [sub, fakeFile('a.jpg', 'A')], {
      withEntries: false,
    })

    const listed = await collect(wrap(root))
    expect(listed.map(([name]) => name)).toEqual(['sub', 'a.jpg'])

    const dirEntry = handleAt(listed, 0)
    expect('getDirectory' in dirEntry).toBe(true)
    const nested = await collect(dirEntry as AssetDirectoryHandle)
    expect(nested.map(([name]) => name)).toEqual(['b.jpg'])

    const fileEntry = handleAt(listed, 1)
    expect('getDirectory' in fileEntry).toBe(false)
    expect(await readText(fileEntry as AssetFileHandle)).toBe('A')
  })
})

describe('isBrowserDirectoryHandle', () => {
  it('accepts an object whose getDirectoryHandle is a function', () => {
    expect(isBrowserDirectoryHandle({ getDirectoryHandle: () => null })).toBe(
      true,
    )
  })

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', 'getDirectoryHandle'],
    [
      'a function carrying the method',
      Object.assign(() => null, { getDirectoryHandle: () => null }),
    ],
    ['an object without the method', { getFileHandle: () => null }],
    ['a non-function property', { getDirectoryHandle: true }],
  ])('rejects %s', (_label, value) => {
    expect(isBrowserDirectoryHandle(value)).toBe(false)
  })
})
