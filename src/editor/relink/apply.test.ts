import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  assetScope,
  bindAssetScope,
  getAssetSource,
  resetAssetSources,
} from '../../photo/assetSources'
import { getBookStoreSnapshot, resetBookStore } from '../bookStore'
import * as projectSession from '../projectSession'
import { applyRelinkEntries, mergeMatchStatuses } from './apply'
import {
  getRelinkStatus,
  replaceRelinkStatuses,
  resetRelinkStore,
} from './statusStore'

describe('applyRelinkEntries', () => {
  afterEach(() => {
    resetRelinkStore()
    resetAssetSources()
    resetBookStore()
    vi.restoreAllMocks()
  })

  it('is a no-op for an empty entry list', async () => {
    const register = vi.spyOn(projectSession, 'registerAssetSource')
    await applyRelinkEntries([], { sourceRootId: 'root', scope: assetScope() })
    expect(register).not.toHaveBeenCalled()
    expect(getBookStoreSnapshot().book.gallery).toEqual([])
  })

  it('patches identity, retains the File, and marks ok', async () => {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1'],
        assets: { a1: { contentHash: 'ab'.repeat(32) } },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    replaceRelinkStatuses(new Map([['a1', 'missing']]))
    const file = new File([new Uint8Array([9])], 'n.jpg', {
      type: 'image/jpeg',
      lastModified: 42,
    })
    const register = vi.spyOn(projectSession, 'registerAssetSource')

    await applyRelinkEntries(
      [
        {
          assetId: 'a1',
          entry: {
            relativePath: 'moved/n.jpg',
            byteSize: 1,
            mtimeMs: 42,
            contentHash: 'a'.repeat(64),
          },
          file,
        },
      ],
      { sourceRootId: 'root-new', scope: assetScope() },
    )

    expect(register).toHaveBeenCalledWith('root-new', expect.anything())
    expect(getAssetSource('a1')).toBe(file)
    expect(getBookStoreSnapshot().book.assets.a1?.relativePath).toBe(
      'moved/n.jpg',
    )
    expect(getBookStoreSnapshot().book.assets.a1?.sourceRootId).toBe('root-new')
    expect(getBookStoreSnapshot().book.assets.a1?.byteSize).toBe(1)
    expect(getBookStoreSnapshot().book.assets.a1?.mtimeMs).toBe(42)
    expect(getBookStoreSnapshot().book.assets.a1?.contentHash).toBe(
      'a'.repeat(64),
    )
    expect(getRelinkStatus('a1')).toBe('ok')
  })

  it('seeds the memory root from the File without reading its body', async () => {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1'],
        assets: { a1: {} },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const file = new File([new Uint8Array([5, 6])], 'n.jpg', {
      type: 'image/jpeg',
      lastModified: 42,
    })
    const read = Blob.prototype.arrayBuffer.bind(file)
    const bodyReads = vi.fn(() => read())
    Object.defineProperty(file, 'arrayBuffer', { value: bodyReads })

    await applyRelinkEntries(
      [
        {
          assetId: 'a1',
          entry: { relativePath: 'moved/n.jpg', byteSize: 2, mtimeMs: 42 },
          file,
        },
      ],
      { sourceRootId: 'root-lazy', scope: assetScope() },
    )

    expect(bodyReads).not.toHaveBeenCalled()
    const source = projectSession.getRegisteredAssetSource('root-lazy')
    const resolved = await source?.resolveFile('root-lazy', 'moved/n.jpg')
    expect(resolved?.ok && resolved.value.size).toBe(2)
    expect(bodyReads).not.toHaveBeenCalled()
    const hashed = await source?.readForHash('root-lazy', 'moved/n.jpg')
    expect(hashed?.ok && [...new Uint8Array(hashed.value)]).toEqual([5, 6])
  })

  it('omits contentHash patch when the entry has none', async () => {
    resetBookStore({
      book: {
        ...getBookStoreSnapshot().book,
        gallery: ['a1'],
        assets: { a1: { contentHash: 'ab'.repeat(32) } },
      },
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const file = new File([new Uint8Array([9])], 'n.jpg', {
      type: 'image/jpeg',
      lastModified: 42,
    })
    await applyRelinkEntries(
      [
        {
          assetId: 'a1',
          entry: {
            relativePath: 'moved/n.jpg',
            byteSize: 1,
            mtimeMs: 42,
          },
          file,
        },
      ],
      { sourceRootId: 'root-new', scope: assetScope() },
    )
    expect(getBookStoreSnapshot().book.assets.a1?.contentHash).toBe(
      'ab'.repeat(32),
    )
  })

  it('entries matched in a book left meanwhile land nowhere: the open book’s photo of the same name keeps its own', async () => {
    let open = 'book-a'
    bindAssetScope(() => open)
    try {
      resetBookStore({
        book: {
          ...getBookStoreSnapshot().book,
          gallery: ['a1'],
          assets: { a1: { relativePath: 'n.jpg', byteSize: 7 } },
        },
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      replaceRelinkStatuses(new Map([['a1', 'missing']]))
      const scope = assetScope()
      // book B opens before the matches of book A apply
      open = 'book-b'
      const register = vi.spyOn(projectSession, 'registerAssetSource')
      const file = new File([new Uint8Array([9])], 'n.jpg', {
        lastModified: 42,
      })

      await applyRelinkEntries(
        [
          {
            assetId: 'a1',
            entry: { relativePath: 'n.jpg', byteSize: 1, mtimeMs: 42 },
            file,
          },
        ],
        { sourceRootId: 'root-a', scope },
      )

      expect(getAssetSource('a1')).toBeUndefined()
      expect(getBookStoreSnapshot().book.assets.a1).toStrictEqual({
        relativePath: 'n.jpg',
        byteSize: 7,
      })
      expect(getRelinkStatus('a1')).toBe('missing')
      expect(register).not.toHaveBeenCalled()
    } finally {
      bindAssetScope(() => '')
    }
  })

  it('mergeMatchStatuses drops ok and keeps problems', () => {
    replaceRelinkStatuses(new Map([['keep', 'missing']]))
    mergeMatchStatuses(
      new Map([
        ['keep', 'ok'],
        ['mod', 'modified'],
      ]),
    )
    expect(getRelinkStatus('keep')).toBeUndefined()
    expect(getRelinkStatus('mod')).toBe('modified')
  })
})
