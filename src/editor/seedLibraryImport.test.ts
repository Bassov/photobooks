import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryAssetSource } from '../assets'
import { cacheKeyFromIdentity } from '../assets/cacheKey'
import {
  enqueueGalleryAssets,
  getBookStoreSnapshot,
  patchAssetRecord,
  resetBookStore,
} from './bookStore'
import {
  getRegisteredAssetSource,
  registerAssetSource,
  resetProjectSessionForTests,
} from './projectSession'
import {
  isMemoryBackedRoot,
  memorySourceForRoot,
  seedAndHashEntry,
} from './seedLibraryImport'
import { resetPendingHashesForTests, awaitPendingHashes } from './pendingHashes'

const putCachedThumbForHash = vi.hoisted(() => vi.fn(() => Promise.resolve()))
const putCachedTierForHash = vi.hoisted(() => vi.fn(() => Promise.resolve()))

vi.mock('./thumbCache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./thumbCache')>()
  return {
    ...actual,
    putCachedThumbForHash: (
      ...args: Parameters<typeof putCachedThumbForHash>
    ) => putCachedThumbForHash(...args),
  }
})

vi.mock('../photo/tierCache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../photo/tierCache')>()
  return {
    ...actual,
    putCachedTierForHash: (...args: Parameters<typeof putCachedTierForHash>) =>
      putCachedTierForHash(...args),
  }
})

describe('seedLibraryImport', () => {
  beforeEach(() => {
    resetBookStore()
    resetProjectSessionForTests()
    resetPendingHashesForTests()
    putCachedThumbForHash.mockClear()
    putCachedTierForHash.mockClear()
  })

  afterEach(() => {
    resetBookStore()
    resetProjectSessionForTests()
    resetPendingHashesForTests()
    vi.unstubAllGlobals()
  })

  it('memorySourceForRoot reuses a registered MemoryAssetSource', () => {
    const first = memorySourceForRoot('root-reuse')
    const second = memorySourceForRoot('root-reuse')
    expect(second).toBe(first)
    expect(getRegisteredAssetSource('root-reuse')).toBe(first)
  })

  it('memorySourceForRoot does not overwrite a non-seedable registered source', () => {
    const fsaLike = {
      scanRoot: () => Promise.resolve({ ok: true as const, value: [] }),
      resolveFile: () =>
        Promise.resolve({ ok: false as const, code: 'not-found' as const }),
      readForHash: () =>
        Promise.resolve({ ok: false as const, code: 'not-found' as const }),
    }
    registerAssetSource('root-plain', fsaLike)
    const created = memorySourceForRoot('root-plain')
    expect(typeof created.seedFile).toBe('function')
    expect(getRegisteredAssetSource('root-plain')).toBe(fsaLike)
  })

  it('isMemoryBackedRoot is true for memory or unregistered roots only', () => {
    registerAssetSource('root-mem', createMemoryAssetSource())
    registerAssetSource('root-fsa', {
      scanRoot: () => Promise.resolve({ ok: true as const, value: [] }),
      resolveFile: () =>
        Promise.resolve({ ok: false as const, code: 'not-found' as const }),
      readForHash: () =>
        Promise.resolve({ ok: false as const, code: 'not-found' as const }),
    })
    expect(isMemoryBackedRoot('root-mem')).toBe(true)
    expect(isMemoryBackedRoot('root-unregistered')).toBe(true)
    expect(isMemoryBackedRoot('root-fsa')).toBe(false)
  })

  it('seedAndHashEntry without a memory source only puts identity caches', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const file = new File([new Uint8Array([1, 2])], 'f.jpg', {
      type: 'image/jpeg',
    })
    const expectedKey = cacheKeyFromIdentity({
      sourceRootId: 'root-fsa',
      relativePath: 'f.jpg',
      byteSize: file.size,
      mtimeMs: file.lastModified,
    })
    const arrayBufferSpy = vi.spyOn(file, 'arrayBuffer')
    await seedAndHashEntry({
      assetId: 'asset-fsa',
      file,
      relativePath: 'f.jpg',
      sourceRootId: 'root-fsa',
    })
    await awaitPendingHashes()
    expect(arrayBufferSpy).not.toHaveBeenCalled()
    expect(putCachedThumbForHash).toHaveBeenCalledWith('asset-fsa', expectedKey)
    expect(putCachedTierForHash).toHaveBeenCalledWith('asset-fsa', expectedKey)
  })

  it('seedAndHashEntry keys the caches by a root patch still waiting for its frame', async () => {
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
    const file = new File([new Uint8Array([1, 2, 3])], 'm.jpg', {
      lastModified: 5,
    })
    const book = getBookStoreSnapshot().book
    resetBookStore({
      book: {
        ...book,
        gallery: ['moved'],
        assets: {
          moved: {
            sourceRootId: 'old-root',
            relativePath: 'm.jpg',
            byteSize: file.size,
            mtimeMs: 5,
          },
        },
      },
      sessionMeta: new Map(),
      importRunning: true,
      importExpectedCount: 1,
    })
    // A rescan found the photo under the new folder (enqueueScannedGalleryList).
    patchAssetRecord('moved', { sourceRootId: 'new-root' })
    await seedAndHashEntry({
      assetId: 'moved',
      file,
      relativePath: 'm.jpg',
      sourceRootId: 'new-root',
    })
    await awaitPendingHashes()
    const expectedKey = cacheKeyFromIdentity({
      sourceRootId: 'new-root',
      relativePath: 'm.jpg',
      byteSize: file.size,
      mtimeMs: 5,
    })
    expect(putCachedThumbForHash).toHaveBeenCalledWith('moved', expectedKey)
    expect(putCachedTierForHash).toHaveBeenCalledWith('moved', expectedKey)
  })

  it('seedAndHashEntry skips identity puts when the asset has no cache key', async () => {
    const file = new File([new Uint8Array([1])], 'nokey.jpg', {
      type: 'image/jpeg',
    })
    await seedAndHashEntry({
      assetId: 'asset-nokey',
      file,
      relativePath: '',
      sourceRootId: 'root-fsa',
    })
    await awaitPendingHashes()
    expect(putCachedThumbForHash).not.toHaveBeenCalled()
    expect(putCachedTierForHash).not.toHaveBeenCalled()
  })

  it('seedAndHashEntry seeds bytes and puts caches under identity key', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const file = new File([new Uint8Array([1, 2, 3])], 's.jpg', {
      type: 'image/jpeg',
    })
    const expectedKey = cacheKeyFromIdentity({
      sourceRootId: 'root-seed',
      relativePath: 's.jpg',
      byteSize: file.size,
      mtimeMs: file.lastModified,
    })
    enqueueGalleryAssets([
      {
        assetId: 'asset-seed',
        meta: {
          name: 's.jpg',
          correctedWidth: 1,
          correctedHeight: 1,
          orientation: 1,
          aspect: 1,
        },
        asset: {
          sourceRootId: 'root-seed',
          relativePath: 's.jpg',
          byteSize: file.size,
          mtimeMs: file.lastModified,
        },
      },
    ])
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.gallery).toContain('asset-seed')
    })
    const source = createMemoryAssetSource()
    const seedSpy = vi.spyOn(source, 'seedFile')
    await seedAndHashEntry({
      assetId: 'asset-seed',
      file,
      relativePath: 's.jpg',
      sourceRootId: 'root-seed',
      memorySource: source,
    })
    expect(seedSpy).toHaveBeenCalledWith(
      'root-seed',
      's.jpg',
      file,
      file.lastModified,
    )
    await awaitPendingHashes()
    expect(putCachedThumbForHash).toHaveBeenCalledWith(
      'asset-seed',
      expectedKey,
    )
    expect(putCachedTierForHash).toHaveBeenCalledWith('asset-seed', expectedKey)
    expect(
      getBookStoreSnapshot().book.assets['asset-seed']?.contentHash,
    ).toBeUndefined()
  })

  it('seedAndHashEntry seeds the File without reading its body', async () => {
    vi.stubGlobal(
      'requestAnimationFrame',
      (cb: FrameRequestCallback): number => {
        cb(0)
        return 1
      },
    )
    const bytes = new Uint8Array([7, 8, 9]).buffer
    const file = new File([bytes], 'k.jpg', { type: 'image/jpeg' })
    enqueueGalleryAssets([
      {
        assetId: 'asset-known',
        meta: {
          name: 'k.jpg',
          correctedWidth: 1,
          correctedHeight: 1,
          orientation: 1,
          aspect: 1,
        },
        asset: {
          sourceRootId: 'root-known',
          relativePath: 'k.jpg',
          byteSize: file.size,
          mtimeMs: file.lastModified,
        },
      },
    ])
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.gallery).toContain('asset-known')
    })
    const source = createMemoryAssetSource()
    const seedSpy = vi.spyOn(source, 'seedFile')
    const arrayBufferSpy = vi.spyOn(file, 'arrayBuffer')
    await seedAndHashEntry({
      assetId: 'asset-known',
      file,
      relativePath: 'k.jpg',
      sourceRootId: 'root-known',
      memorySource: source,
    })
    expect(arrayBufferSpy).not.toHaveBeenCalled()
    expect(seedSpy).toHaveBeenCalledWith(
      'root-known',
      'k.jpg',
      file,
      file.lastModified,
    )
    const read = await source.readForHash('root-known', 'k.jpg')
    expect(read.ok && [...new Uint8Array(read.value)]).toEqual([7, 8, 9])
    await awaitPendingHashes()
    expect(putCachedThumbForHash).toHaveBeenCalledOnce()
  })
})
