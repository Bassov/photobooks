import { describe, expect, it } from 'vitest'
import { resolveParentFrames, type Book, type Frame } from '../../core'
import { makeBook, makeFrame, makeSpread } from '../../core/testing/fixtures'
import { publishBook } from '../../project'
import type { SiteBookData } from '../siteInput'
import { buildSiteTree, SITE_MANIFEST_PATH } from './buildSiteTree'
import type { SiteTree } from './types'
import {
  derivativesFor,
  fileText,
  photoHash,
  publishAll,
  referencedPaths,
  sha256Hex,
} from './siteExport.test-helpers'

const decoder = new TextDecoder()
const encoder = new TextEncoder()

/** An id as the editor mints it: the file name is in it. */
const fileId = (n: number) => `asset-${String(n)}-IMG_000${String(n)}.jpg`

/** A folder file record of photo `n` (`Trips/Alps/IMG_000n.jpg`). */
function folderAsset(n: number): Book['assets'][string] {
  return {
    contentHash: photoHash(n),
    sourceRootId: 'root-7f3a',
    relativePath: `Trips/Alps/IMG_000${String(n)}.jpg`,
    byteSize: 1000 + n,
    mtimeMs: 1_700_000_000_000 + n,
  }
}

async function exportOf(books: readonly Book[], hashes: readonly number[]) {
  const { meta, revisions } = publishAll(books)
  return buildSiteTree({
    meta,
    revisions,
    derivatives: hashes.flatMap((n) => derivativesFor(photoHash(n))),
  })
}

/** Every file of the export as text, binaries too. */
function everyFile(tree: SiteTree): string {
  return tree.files.map((file) => decoder.decode(file.bytes)).join('\n')
}

function bookData(tree: SiteTree): SiteBookData {
  const site = JSON.parse(fileText(tree, SITE_MANIFEST_PATH) ?? '') as {
    books: { path: string }[]
  }
  const dir = site.books[0]?.path ?? ''
  return JSON.parse(fileText(tree, `${dir}book.json`) ?? '') as SiteBookData
}

/** One placed (1), one unplaced (2) and one removed (3) photo. */
function threePhotos(): Book {
  return makeBook({
    id: 'book-alps',
    title: 'Alps',
    assets: { [fileId(1)]: folderAsset(1), [fileId(2)]: folderAsset(2) },
    gallery: [fileId(1), fileId(2)],
    spreads: [
      makeSpread({
        id: 'spread-1',
        frames: [makeFrame({ id: 'frame-1', assetId: fileId(1) })],
      }),
    ],
    removedPhotos: [
      {
        sourceRootId: 'root-7f3a',
        relativePath: 'Trips/Alps/IMG_0003.jpg',
        byteSize: 1003,
        mtimeMs: 1_700_000_000_003,
      },
    ],
  })
}

describe('buildSiteTree: only the photos the book shows', () => {
  it('no name, path or id of an unplaced or removed photo is in any file', async () => {
    const tree = await exportOf([threePhotos()], [1, 2])
    const leaks = tree.files.flatMap((file) => {
      const text = decoder.decode(file.bytes)
      return [
        'IMG_0002',
        'IMG_0003',
        'Trips/Alps',
        'root-7f3a',
        'removedPhotos',
        photoHash(2),
      ]
        .filter((leak) => text.includes(leak))
        .map((leak) => `${file.path}: ${leak}`)
    })
    expect(leaks).toStrictEqual([])
  })

  it('ids in the public files name no file of the disk, the placed photo too', async () => {
    const tree = await exportOf([threePhotos()], [1, 2])
    expect(everyFile(tree)).not.toContain('IMG_0001')
    const data = bookData(tree)
    const [id] = Object.keys(data.images)
    expect(Object.keys(data.book.assets)).toStrictEqual([id])
    expect(data.book.spreads[0]?.frames[0]?.assetId).toBe(id)
    expect(data.book.gallery).toStrictEqual([])
    expect(data.book.removedPhotos).toBeUndefined()
  })
})

/**
 * Cover (front 1, back 6), endpapers (2), parent A (3, 4), a spread with
 * its own photo (1), a spread replacing 3 by 5 and hiding 4; parent B (7)
 * is on no spread, photo 8 is unplaced.
 */
function designedBook(): Book {
  const ids = [1, 2, 3, 4, 5, 6, 7, 8]
  const book = makeBook({
    id: 'book-designed',
    title: 'Designed',
    assets: Object.fromEntries(ids.map((n) => [fileId(n), folderAsset(n)])),
    gallery: ids.map(fileId),
    parents: [
      {
        id: 'parent-a',
        name: 'A',
        frames: [
          makeFrame({ id: 'pf-1', assetId: fileId(3), z: 0 }),
          makeFrame({
            id: 'pf-2',
            assetId: fileId(4),
            z: 1,
            rect: { x: 160, y: 10, width: 100, height: 100 },
          }),
        ],
        guides: [],
      },
      {
        id: 'parent-b',
        name: 'B',
        frames: [makeFrame({ id: 'pb-1', assetId: fileId(7) })],
        guides: [],
      },
    ],
    defaultParentId: 'parent-a',
    spreads: [
      makeSpread({
        id: 'spread-1',
        frames: [
          makeFrame({
            id: 'own-1',
            assetId: fileId(1),
            z: 2,
            crop: { zoom: 1.5, center: { x: 0.3, y: 0.6 } },
          }),
        ],
      }),
      makeSpread({
        id: 'spread-2',
        parentOverrides: {
          hiddenIds: ['pf-2'],
          frames: [
            {
              ...makeFrame({ id: 'copy-1', assetId: fileId(5), z: 0 }),
              overridesId: 'pf-1',
            },
          ],
        },
        frames: [],
      }),
    ],
  })
  book.cover.front.assetId = fileId(1)
  book.cover.back.assetId = fileId(6)
  book.endpapers.front.assetId = fileId(2)
  book.endpapers.back.assetId = fileId(2)
  return book
}

type Shown = Omit<Frame, 'assetId'> & { layer: string; src: string | null }

/** What each page shows: frames in paint order with their picture source. */
function shownPages(book: Book, srcOf: (assetId?: string) => string | null) {
  const pictures = (place: { assetId?: string | undefined }) =>
    srcOf(place.assetId)
  return {
    cover: [book.cover.front, book.cover.spine, book.cover.back].map(pictures),
    endpapers: [book.endpapers.front, book.endpapers.back].map(pictures),
    spreads: book.spreads.map((spread) =>
      resolveParentFrames(book, spread).map(
        ({ frame: { assetId, ...frame }, layer }): Shown => ({
          ...frame,
          layer,
          src: srcOf(assetId),
        }),
      ),
    ),
  }
}

/** The display source the export wrote before (frames keyed by file ids). */
async function displaySrc(hash: string): Promise<string> {
  const bytes = encoder.encode(`${hash}:site-display`)
  return `../../assets/${await sha256Hex(bytes)}.webp`
}

describe('buildSiteTree: public ids show the same book', () => {
  it('pages, masters, cover and endpapers show the photos they showed', async () => {
    const book = designedBook()
    const tree = await exportOf([book], [1, 2, 3, 4, 5, 6, 7, 8])
    const data = bookData(tree)

    const before = new Map<string, string>()
    for (const [id, asset] of Object.entries(book.assets)) {
      before.set(id, await displaySrc(asset.contentHash ?? ''))
    }
    const shownBefore = shownPages(book, (id) =>
      id === undefined ? null : (before.get(id) ?? null),
    )
    const shownAfter = shownPages(data.book, (id) =>
      id === undefined ? null : (data.images[id]?.src ?? null),
    )
    expect(shownAfter).toStrictEqual(shownBefore)
    // 3 is on spread 1 through parent A, 4 on spread 1 only.
    expect(shownAfter.spreads[0]?.map((frame) => frame.id)).toStrictEqual([
      'pf-1',
      'pf-2',
      'own-1',
    ])

    const text = everyFile(tree)
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      expect(text).not.toContain(`IMG_000${String(n)}`)
    }
    // Neither parent B's photo (on no page) nor the unplaced one is in the site.
    expect(text).not.toContain(photoHash(7))
    expect(text).not.toContain(photoHash(8))
    expect(Object.keys(data.images)).toHaveLength(6)
    expect(Object.keys(data.book.assets).sort()).toStrictEqual(
      Object.keys(data.images).sort(),
    )
  })

  it('endpapers switched off keep their photo out of the site', async () => {
    const book = designedBook()
    book.settings.endpapers.enabled = false
    const tree = await exportOf([book], [1, 2, 3, 4, 5, 6])
    const data = bookData(tree)
    expect(everyFile(tree)).not.toContain(photoHash(2))
    expect(data.book.endpapers.front.assetId).toBeUndefined()
  })

  it('a photo without a content hash still gets a public id and no file name', async () => {
    const book = designedBook()
    const unhashed = folderAsset(6)
    delete unhashed.contentHash
    book.assets[fileId(6)] = unhashed
    const tree = await exportOf([book], [1, 2, 3, 4, 5])
    const data = bookData(tree)
    expect(everyFile(tree)).not.toContain('IMG_0006')
    const back = data.book.cover.back.assetId ?? ''
    expect(back).not.toBe('')
    expect(Object.hasOwn(data.book.assets, back)).toBe(true)
  })
})

describe('buildSiteTree: republishing keeps links and picture files', () => {
  it('the second publish of an edited book keeps the paths, ids and sources of its photos', async () => {
    const book = designedBook()
    const first = publishBook({}, book, 1_000)
    const derivatives = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) =>
      derivativesFor(photoHash(n)),
    )
    const before = await buildSiteTree({
      meta: first.meta,
      revisions: [first.revision],
      derivatives,
    })
    // The draft gains an unplaced and a removed photo, then is published again.
    const edited: Book = {
      ...book,
      assets: { ...book.assets, [fileId(9)]: folderAsset(9) },
      gallery: [...book.gallery, fileId(9)],
      removedPhotos: [
        { sourceRootId: 'root-7f3a', relativePath: 'Trips/Alps/IMG_0010.jpg' },
      ],
    }
    const again = publishBook(first.meta, edited, 2_000)
    const after = await buildSiteTree({
      meta: again.meta,
      revisions: [again.revision],
      derivatives,
    })

    const pathsOf = (tree: SiteTree) =>
      tree.files
        .map((file) => file.path)
        .filter((path) => !path.startsWith('viewer/'))
    expect(pathsOf(after)).toStrictEqual(pathsOf(before))
    expect(bookData(after).images).toStrictEqual(bookData(before).images)
    expect(bookData(after).book.spreads).toStrictEqual(
      bookData(before).book.spreads,
    )
    const present = new Set(after.files.map((file) => file.path))
    for (const path of referencedPaths(after)) {
      expect(present, path).toContain(path)
    }
  })
})
