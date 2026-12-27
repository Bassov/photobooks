import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  enqueueGalleryAssets,
  getBookStoreSnapshot,
  getLatestAssetSessionMeta,
  resetBookStore,
  setAssetSessionMeta,
} from './bookStore'
import {
  enqueueManifestGalleryList,
  enqueueScannedGalleryList,
} from './enqueueScannedGalleryList'

beforeEach(() => {
  resetBookStore()
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback): number => {
    cb(0)
    return 1
  })
})

describe('enqueueScannedGalleryList', () => {
  it('enqueues accepted paths as placeholders before any File exists', () => {
    const result = enqueueScannedGalleryList('root-1', [
      { relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 },
      { relativePath: 'notes.txt', byteSize: 2, mtimeMs: 1 },
      { relativePath: 'b.png', byteSize: 20, mtimeMs: 2 },
    ])

    expect(result.enqueued.map((e) => e.relativePath)).toEqual([
      'a.jpg',
      'b.png',
    ])
    expect(result.skipped).toHaveLength(1)
    const { book } = getBookStoreSnapshot()
    expect(book.gallery).toHaveLength(2)
    expect(book.gallery.map((id) => book.assets[id]?.relativePath)).toEqual([
      'a.jpg',
      'b.png',
    ])
    expect(book.assets[book.gallery[0] ?? '']?.byteSize).toBe(10)
  })

  it('skips paths already in the gallery', () => {
    enqueueScannedGalleryList('root-1', [
      { relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 },
    ])
    const again = enqueueScannedGalleryList('root-1', [
      { relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 },
      { relativePath: 'b.jpg', byteSize: 11, mtimeMs: 2 },
    ])
    expect(again.alreadyPresent.map((e) => e.relativePath)).toEqual(['a.jpg'])
    expect(again.enqueued.map((e) => e.relativePath)).toEqual(['b.jpg'])
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(2)
  })

  it('a file edited in its own folder keeps its id (same root, new size and date)', () => {
    enqueueScannedGalleryList('root-1', [
      { relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 },
    ])
    const [id] = getBookStoreSnapshot().book.gallery
    const again = enqueueScannedGalleryList('root-1', [
      { relativePath: 'a.jpg', byteSize: 99, mtimeMs: 9 },
    ])
    expect(again.alreadyPresent).toHaveLength(1)
    expect(getBookStoreSnapshot().book.gallery).toEqual([id])
  })

  it('another file at the same path in another folder is a new photo; the old one keeps its folder', () => {
    for (const other of [
      { byteSize: 11, mtimeMs: 1 },
      { byteSize: 10, mtimeMs: 2 },
    ]) {
      resetBookStore()
      enqueueScannedGalleryList('root-old', [
        { relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 },
      ])
      const [kept = ''] = getBookStoreSnapshot().book.gallery
      const result = enqueueScannedGalleryList('root-new', [
        { relativePath: 'a.jpg', ...other },
      ])
      expect(result.enqueued).toHaveLength(1)
      expect(result.alreadyPresent).toHaveLength(0)
      const { book } = getBookStoreSnapshot()
      expect(book.gallery).toHaveLength(2)
      const added = book.gallery.find((id) => id !== kept) ?? ''
      expect(book.assets[kept]?.sourceRootId).toBe('root-old')
      expect(book.assets[kept]?.byteSize).toBe(10)
      expect(book.assets[added]).toMatchObject({
        sourceRootId: 'root-new',
        relativePath: 'a.jpg',
        ...other,
      })
    }
  })

  it('the same file in another folder (moved, copied) keeps its id and is read from that folder now', () => {
    enqueueScannedGalleryList('root-old', [
      { relativePath: 'trip/a.jpg', byteSize: 10, mtimeMs: 1 },
    ])
    const [id = ''] = getBookStoreSnapshot().book.gallery
    const result = enqueueScannedGalleryList('root-new', [
      { relativePath: 'trip/a.jpg', byteSize: 10, mtimeMs: 1 },
    ])
    expect(result.alreadyPresent).toHaveLength(1)
    expect(result.enqueued).toHaveLength(0)
    const { book } = getBookStoreSnapshot()
    expect(book.gallery).toEqual([id])
    expect(book.assets[id]?.sourceRootId).toBe('root-new')
  })

  it('an old row without folder, size or date keeps its id and gets no folder', () => {
    enqueueGalleryAssets([{ assetId: 'row', asset: { relativePath: 'a.jpg' } }])
    const result = enqueueScannedGalleryList('root-new', [
      { relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 },
    ])
    expect(result.alreadyPresent).toHaveLength(1)
    const { book } = getBookStoreSnapshot()
    expect(book.gallery).toEqual(['row'])
    expect(book.assets.row?.sourceRootId).toBeUndefined()
  })

  it('a second pass of the new folder finds the new photo, not the old one of the same path', () => {
    enqueueScannedGalleryList('root-old', [
      { relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 },
    ])
    enqueueScannedGalleryList('root-new', [
      { relativePath: 'a.jpg', byteSize: 20, mtimeMs: 2 },
    ])
    const again = enqueueScannedGalleryList('root-new', [
      { relativePath: 'a.jpg', byteSize: 20, mtimeMs: 2 },
    ])
    expect(again.alreadyPresent).toHaveLength(1)
    const { book } = getBookStoreSnapshot()
    expect(book.gallery).toHaveLength(2)
    expect(
      book.gallery.map((id) => book.assets[id]?.sourceRootId).sort(),
    ).toEqual(['root-new', 'root-old'])
  })

  it('can enqueue without flipping importRunning', () => {
    enqueueScannedGalleryList(
      'root-1',
      [{ relativePath: 'a.jpg', byteSize: 1, mtimeMs: 1 }],
      { markImportRunning: false },
    )
    expect(getBookStoreSnapshot().importRunning).toBe(false)
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(1)
  })

  it('enqueues nested heic with webp; skips tiff', () => {
    const result = enqueueScannedGalleryList('root-1', [
      { relativePath: 'nest/a.heic', byteSize: 1, mtimeMs: 1 },
      { relativePath: 'nest/b.tiff', byteSize: 2, mtimeMs: 2 },
      { relativePath: 'nest/c.webp', byteSize: 3, mtimeMs: 3 },
    ])
    expect(result.enqueued.map((e) => e.relativePath)).toEqual([
      'nest/a.heic',
      'nest/c.webp',
    ])
    expect(result.skipped).toHaveLength(1)
    expect(result.skipped[0]?.relativePath).toBe('nest/b.tiff')
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(2)
  })

  it('does nothing for an empty scan', () => {
    const result = enqueueScannedGalleryList('root-1', [])
    expect(result).toEqual({
      enqueued: [],
      alreadyPresent: [],
      skipped: [],
    })
    expect(getBookStoreSnapshot().book.gallery).toHaveLength(0)
    expect(getBookStoreSnapshot().importRunning).toBe(false)
  })

  it('seeds aspect slots from manifest dimensions', () => {
    enqueueManifestGalleryList('root-1', {
      'wide.jpg': {
        byteSize: 10,
        mtimeMs: 1,
        width: 300,
        height: 100,
        orientation: 1,
      },
      'tall.jpg': {
        byteSize: 11,
        mtimeMs: 2,
        width: 100,
        height: 200,
        orientation: 1,
      },
    })
    const { book, sessionMeta } = getBookStoreSnapshot()
    expect(book.gallery).toHaveLength(2)
    const aspects = book.gallery.map((id) => sessionMeta.get(id)?.aspect)
    expect(aspects).toEqual([3, 0.5])
  })

  it('restores aspect on already-present gallery ids from dimsByPath', () => {
    enqueueScannedGalleryList('root-1', [
      { relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 },
    ])
    const id = getBookStoreSnapshot().book.gallery[0]
    expect(id).toBeDefined()
    expect(getBookStoreSnapshot().sessionMeta.get(id ?? '')?.aspect).toBe(1)

    enqueueScannedGalleryList(
      'root-1',
      [{ relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 }],
      {
        markImportRunning: false,
        dimsByPath: new Map([
          [
            'a.jpg',
            {
              byteSize: 10,
              mtimeMs: 1,
              width: 400,
              height: 100,
              orientation: 1,
            },
          ],
        ]),
      },
    )
    expect(getBookStoreSnapshot().sessionMeta.get(id ?? '')?.aspect).toBe(4)
  })

  it('does not overwrite a known non-default aspect from dimsByPath', () => {
    enqueueManifestGalleryList('root-1', {
      'a.jpg': {
        byteSize: 10,
        mtimeMs: 1,
        width: 300,
        height: 100,
        orientation: 1,
      },
    })
    const id = getBookStoreSnapshot().book.gallery[0]
    expect(getBookStoreSnapshot().sessionMeta.get(id ?? '')?.aspect).toBe(3)

    enqueueScannedGalleryList(
      'root-1',
      [{ relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 }],
      {
        markImportRunning: false,
        dimsByPath: new Map([
          [
            'a.jpg',
            {
              byteSize: 10,
              mtimeMs: 1,
              width: 100,
              height: 100,
              orientation: 1,
            },
          ],
        ]),
      },
    )
    expect(getBookStoreSnapshot().sessionMeta.get(id ?? '')?.aspect).toBe(3)
  })

  it.each([
    ['the 1×1 placeholder with a thumb aspect', 1, 1, 1.5],
    ['a width-only placeholder', 1, 4000, 1.5],
    ['a height-only placeholder', 6000, 1, 1.5],
    ['real dims at the default aspect', 500, 500, 1],
  ])(
    'manifest dims replace %s on an already-present id',
    (_label, correctedWidth, correctedHeight, aspect) => {
      enqueueScannedGalleryList('root-1', [
        { relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 },
      ])
      const id = getBookStoreSnapshot().book.gallery[0] ?? ''
      setAssetSessionMeta(id, {
        name: 'a.jpg',
        correctedWidth,
        correctedHeight,
        orientation: 1,
        aspect,
      })

      enqueueScannedGalleryList(
        'root-1',
        [{ relativePath: 'a.jpg', byteSize: 10, mtimeMs: 1 }],
        {
          markImportRunning: false,
          dimsByPath: new Map([
            [
              'a.jpg',
              {
                byteSize: 10,
                mtimeMs: 1,
                width: 6000,
                height: 3000,
                orientation: 1,
              },
            ],
          ]),
        },
      )

      expect(getLatestAssetSessionMeta(id)).toMatchObject({
        correctedWidth: 6000,
        correctedHeight: 3000,
        aspect: 2,
      })
    },
  )

  it('uses default aspect when manifest dims omit width or height', () => {
    enqueueManifestGalleryList('root-1', {
      'a.jpg': { byteSize: 10, mtimeMs: 1, width: 200 },
    })
    const id = getBookStoreSnapshot().book.gallery[0]
    expect(getBookStoreSnapshot().sessionMeta.get(id ?? '')?.aspect).toBe(1)
  })
})
