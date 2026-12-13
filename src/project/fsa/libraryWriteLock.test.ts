import { afterEach, describe, expect, it, vi } from 'vitest'

import type { SavedTemplate } from '../../core'
import type { LibraryMeta } from '../types'
import { loadBookTextSync } from './bookLoadWorkerClient'
import { createFakeBrowserDirectory } from './browserDirectory.test-helpers'
import { createFsaLibraryStorage } from './fsaLibraryStorage'
import { createMemoryDirectory } from './memoryDirectory'
import {
  createLibraryChangeChannel,
  libraryLockName,
  withLibraryLock,
} from './libraryWriteLock'

/** Web Locks stand-in: one holder per name at a time, in request order. */
function fakeLocks() {
  const tails = new Map<string, Promise<unknown>>()
  const names: string[] = []
  return {
    names,
    request: (name: string, run: () => Promise<unknown>) => {
      names.push(name)
      const next = (tails.get(name) ?? Promise.resolve()).then(run)
      tails.set(
        name,
        next.catch(() => undefined),
      )
      return next
    },
  }
}

/** In-process BroadcastChannel: a post reaches every other object of the name. */
class FakeChannel {
  static open: FakeChannel[] = []
  readonly listeners = new Set<() => void>()
  constructor(readonly name: string) {
    FakeChannel.open.push(this)
  }
  postMessage(): void {
    for (const other of FakeChannel.open) {
      if (other !== this && other.name === this.name) {
        other.listeners.forEach((listener) => {
          listener()
        })
      }
    }
  }
  addEventListener(_type: string, listener: () => void): void {
    this.listeners.add(listener)
  }
  removeEventListener(_type: string, listener: () => void): void {
    this.listeners.delete(listener)
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  FakeChannel.open = []
})

function template(id: string): SavedTemplate {
  return {
    id: `user-${id}`,
    name: id,
    pages: 2,
    slots: [{ x: 0, y: 0, w: 50, h: 100 }],
  }
}

describe('library.json write lock', () => {
  it('runs unlocked without a name or without Web Locks', async () => {
    const locks = fakeLocks()
    vi.stubGlobal('navigator', { locks })
    expect(await withLibraryLock(undefined, () => Promise.resolve(1))).toBe(1)
    expect(locks.names).toEqual([])
    vi.stubGlobal('navigator', {})
    expect(await withLibraryLock('lib', () => Promise.resolve(2))).toBe(2)
  })

  it('names the lock after the library folder', async () => {
    const locks = fakeLocks()
    vi.stubGlobal('navigator', { locks })
    expect(await withLibraryLock('lib', () => Promise.resolve(3))).toBe(3)
    expect(locks.names).toEqual(['lib'])
    expect(libraryLockName('Photos')).toBe('photobooks:library:Photos')
  })

  it('has no change channel without a name or without BroadcastChannel', () => {
    vi.stubGlobal('BroadcastChannel', FakeChannel)
    expect(createLibraryChangeChannel(undefined)).toBeNull()
    vi.stubGlobal('BroadcastChannel', undefined)
    expect(createLibraryChangeChannel('lib')).toBeNull()
  })

  it('tells the other channels of the name, not itself; unsubscribe stops it', () => {
    vi.stubGlobal('BroadcastChannel', FakeChannel)
    const mine = createLibraryChangeChannel('lib')
    const theirs = createLibraryChangeChannel('lib')
    const elsewhere = createLibraryChangeChannel('other')
    const own = vi.fn()
    const heard = vi.fn()
    const unrelated = vi.fn()
    mine?.subscribe(own)
    const off = theirs?.subscribe(heard)
    elsewhere?.subscribe(unrelated)
    mine?.post()
    expect([own, heard, unrelated].map((f) => f.mock.calls.length)).toEqual([
      0, 1, 0,
    ])
    off?.()
    mine?.post()
    expect(heard).toHaveBeenCalledTimes(1)
  })
})

describe('FSA library.json across two tabs', () => {
  function twoTabs() {
    const locks = fakeLocks()
    vi.stubGlobal('navigator', { locks })
    vi.stubGlobal('BroadcastChannel', FakeChannel)
    const root = createMemoryDirectory()
    const open = () =>
      createFsaLibraryStorage({
        root,
        loadBookText: loadBookTextSync,
        lockName: 'photobooks:library:Shared',
      })
    return { locks, one: open(), two: open() }
  }

  const add = (id: string) => (meta: LibraryMeta) => ({
    ...meta,
    templates: [...(meta.templates ?? []), template(id)],
  })

  it('applies each change to the file as stored, one tab at a time', async () => {
    const { locks, one, two } = twoTabs()
    const results = await Promise.all([
      one.updateLibrary(add('T1')),
      two.updateLibrary(add('T2')),
    ])
    expect(results.every((result) => result.ok)).toBe(true)
    const stored = await one.getLibrary()
    expect(stored.ok && stored.value.templates?.map((t) => t.name)).toEqual([
      'T1',
      'T2',
    ])
    expect(locks.names).toEqual([
      'photobooks:library:Shared',
      'photobooks:library:Shared',
    ])
  })

  it('tells the other tab of a write, not the writer; a failed write tells no one', async () => {
    const { one, two } = twoTabs()
    const heardByOne = vi.fn()
    const heardByTwo = vi.fn()
    one.subscribeLibraryChanges?.(heardByOne)
    two.subscribeLibraryChanges?.(heardByTwo)
    await one.updateLibrary(add('T1'))
    expect(heardByOne).not.toHaveBeenCalled()
    expect(heardByTwo).toHaveBeenCalledTimes(1)
    one.setLockedElsewhere(true)
    await one.updateLibrary(add('T2'))
    expect(heardByTwo).toHaveBeenCalledTimes(1)
  })

  it('locks a browser folder by its name; a bare protocol root has no lock', async () => {
    const locks = fakeLocks()
    vi.stubGlobal('navigator', { locks })
    vi.stubGlobal('BroadcastChannel', FakeChannel)
    const browser = createFsaLibraryStorage({
      root: createFakeBrowserDirectory({ name: 'Photos' }),
      loadBookText: loadBookTextSync,
    })
    await browser.updateLibrary((meta) => meta)
    expect(locks.names).toEqual(['photobooks:library:Photos'])
    expect(browser.subscribeLibraryChanges).toBeTypeOf('function')
    const bare = createFsaLibraryStorage({
      root: createMemoryDirectory(),
      loadBookText: loadBookTextSync,
    })
    await bare.updateLibrary((meta) => meta)
    expect(locks.names).toHaveLength(1)
    expect(bare.subscribeLibraryChanges).toBeUndefined()
  })
})
