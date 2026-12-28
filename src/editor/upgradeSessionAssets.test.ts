import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetAssetSources, retainAssetSource } from '../photo/assetSources'
import {
  enqueueGalleryAssets,
  getBookStoreSnapshot,
  resetBookStore,
} from './bookStore'
import {
  attachMemoryLibraryForTests,
  getRegisteredAssetSource,
  isLibraryBacked,
  resetProjectSessionForTests,
} from './projectSession'
import { resetPendingHashesForTests } from './pendingHashes'
import { makeBook } from '../core/testing/fixtures'
import { IMPORT_BODY_READ_CAP } from './importBodyReads'
import { upgradeSessionAssetsForLibrary } from './upgradeSessionAssets'

describe('upgradeSessionAssetsForLibrary via adopt', () => {
  beforeEach(() => {
    resetBookStore()
    resetProjectSessionForTests()
    resetAssetSources()
    resetPendingHashesForTests()
  })

  afterEach(() => {
    resetBookStore()
    resetProjectSessionForTests()
    resetAssetSources()
    resetPendingHashesForTests()
    vi.clearAllMocks()
  })

  it('writes durable identity for session Files on adopt', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'shot.jpg', {
      type: 'image/jpeg',
    })
    retainAssetSource('asset-session', file)
    enqueueGalleryAssets([
      {
        assetId: 'asset-session',
        meta: {
          name: 'shot.jpg',
          correctedWidth: 10,
          correctedHeight: 5,
          orientation: 1,
          aspect: 2,
        },
      },
    ])
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.gallery).toContain('asset-session')
    })

    expect(
      getBookStoreSnapshot().book.assets['asset-session']?.sourceRootId,
    ).toBeUndefined()

    await attachMemoryLibraryForTests()
    expect(isLibraryBacked()).toBe(true)

    await vi.waitFor(() => {
      const asset = getBookStoreSnapshot().book.assets['asset-session']
      expect(asset?.sourceRootId).toBeDefined()
      expect(asset?.relativePath).toBe('shot.jpg')
      expect(asset?.byteSize).toBe(3)
      expect(asset?.mtimeMs).toBe(file.lastModified)
      expect(asset?.contentHash).toBeUndefined()
    })

    const rootId =
      getBookStoreSnapshot().book.assets['asset-session']?.sourceRootId
    expect(rootId).toBeDefined()
    assert(rootId !== undefined)
    expect(getRegisteredAssetSource(rootId)).toBeDefined()
  })

  it('skips assets that already have complete identity', async () => {
    const file = new File([new Uint8Array([9])], 'kept.jpg', {
      type: 'image/jpeg',
    })
    retainAssetSource('asset-kept', file)
    enqueueGalleryAssets([
      {
        assetId: 'asset-kept',
        meta: {
          name: 'kept.jpg',
          correctedWidth: 4,
          correctedHeight: 4,
          orientation: 1,
          aspect: 1,
        },
        asset: {
          sourceRootId: 'root-existing',
          relativePath: 'kept.jpg',
          byteSize: 1,
          mtimeMs: 1,
        },
      },
    ])
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.gallery).toContain('asset-kept')
    })

    await attachMemoryLibraryForTests()
    await vi.waitFor(() => {
      expect(isLibraryBacked()).toBe(true)
    })
    expect(getBookStoreSnapshot().book.assets['asset-kept']?.sourceRootId).toBe(
      'root-existing',
    )
    expect(getRegisteredAssetSource('root-existing')).toBeUndefined()
  })

  it('upgrades many session assets without reading their bodies', async () => {
    const bodyReads = vi.fn()
    const files = Array.from({ length: 24 }, (_, i) => {
      const file = new File([new Uint8Array([i])], `u-${String(i)}.jpg`, {
        type: 'image/jpeg',
      })
      const read = Blob.prototype.arrayBuffer.bind(file)
      Object.defineProperty(file, 'arrayBuffer', {
        value: () => {
          bodyReads(file.name)
          return read()
        },
      })
      return file
    })
    for (let i = 0; i < files.length; i += 1) {
      const id = `asset-up-${String(i)}`
      const file = files[i]
      assert(file !== undefined)
      retainAssetSource(id, file)
      enqueueGalleryAssets([
        {
          assetId: id,
          meta: {
            name: file.name,
            correctedWidth: 1,
            correctedHeight: 1,
            orientation: 1,
            aspect: 1,
          },
        },
      ])
    }
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.gallery.length).toBe(24)
    })

    await attachMemoryLibraryForTests()
    await vi.waitFor(() => {
      expect(isLibraryBacked()).toBe(true)
      const asset = getBookStoreSnapshot().book.assets['asset-up-0']
      expect(asset?.sourceRootId).toBeDefined()
      expect(asset?.byteSize).toBeDefined()
      expect(asset?.mtimeMs).toBeDefined()
      expect(asset?.contentHash).toBeUndefined()
    })
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.assets['asset-up-23']?.byteSize).toBe(
        1,
      )
    })
    // Identity comes from File.size / lastModified; the memory source keeps
    // the File, so no body is read just to seed metadata.
    expect(bodyReads).not.toHaveBeenCalled()
    const rootId =
      getBookStoreSnapshot().book.assets['asset-up-23']?.sourceRootId
    assert(rootId !== undefined)
    const read = await getRegisteredAssetSource(rootId)?.readForHash(
      rootId,
      'u-23.jpg',
    )
    expect(read?.ok && [...new Uint8Array(read.value)]).toEqual([23])
  })

  it("an upgrade still running when book B opens patches none of B's photos of the same ids", async () => {
    const ids = Array.from(
      { length: IMPORT_BODY_READ_CAP + 1 },
      (_, i) => `asset-${String(i)}`,
    )
    const sessionBook = (id: string) => ({
      book: makeBook({
        id,
        gallery: ids,
        assets: Object.fromEntries(ids.map((assetId) => [assetId, {}])),
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    resetBookStore(sessionBook('book-a'))
    for (const assetId of ids) {
      retainAssetSource(assetId, new File(['a'], `${assetId}.jpg`))
    }
    const registered: string[] = []
    const upgrading = upgradeSessionAssetsForLibrary((rootId) => {
      registered.push(rootId)
    })
    // The first photos are patched before B opens; the last one waits for a slot.
    resetBookStore(sessionBook('book-b'))
    for (const assetId of ids) {
      retainAssetSource(assetId, new File(['b'], `${assetId}.jpg`))
    }
    await upgrading

    expect(registered).toHaveLength(1)
    const { assets } = getBookStoreSnapshot().book
    expect(ids.filter((id) => assets[id]?.sourceRootId !== undefined)).toEqual(
      [],
    )
  })

  it('skips gallery ids without a retained File', async () => {
    enqueueGalleryAssets([
      {
        assetId: 'asset-nofile',
        meta: {
          name: 'gone.jpg',
          correctedWidth: 1,
          correctedHeight: 1,
          orientation: 1,
          aspect: 1,
        },
      },
    ])
    await vi.waitFor(() => {
      expect(getBookStoreSnapshot().book.gallery).toContain('asset-nofile')
    })
    await attachMemoryLibraryForTests()
    expect(
      getBookStoreSnapshot().book.assets['asset-nofile']?.sourceRootId,
    ).toBeUndefined()
  })
})
