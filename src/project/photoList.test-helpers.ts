import { serializeBook, type Asset, type Book } from '../core'
import type { TestContext } from 'vitest'

import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { smallBookJson } from './photoList'

/** A tray photo as a folder read stores it (about 300 bytes in JSON). */
export function trayPhoto(i: number): Asset {
  return {
    sourceRootId: 'root-trip',
    relativePath: `2026/summer/trip-day-${String(i % 30)}/IMG_${String(10_000 + i)}.jpg`,
    byteSize: 3_000_000 + i,
    mtimeMs: 1_798_000_000_000 + i,
    contentHash: (i.toString(16).padStart(8, '0') + 'abcdef01').repeat(4),
    widthPx: 6000,
    heightPx: 4000,
    orientation: 1,
    capturedAt: '2026-07-14T10:11:12.000Z',
    mime: 'image/jpeg',
  }
}

/** Book `big`: `count` tray photos, the first `placed` of them one per frame on 4-frame spreads. */
export function bigTrayBook(count: number, placed: number): Book {
  const gallery = Array.from({ length: count }, (_, i) => `p-${String(i)}`)
  const assets = Object.fromEntries(gallery.map((id, i) => [id, trayPhoto(i)]))
  const spreads = Array.from({ length: Math.ceil(placed / 4) }, (_, s) =>
    makeSpread({
      id: `s-${String(s)}`,
      frames: Array.from({ length: 4 }, (_, f) => {
        const index = s * 4 + f
        return makeFrame({
          id: `s-${String(s)}-f${String(f)}`,
          z: f,
          ...(index < placed
            ? {
                assetId: gallery[index],
                crop: { zoom: 1, center: { x: 0.5, y: 0.5 } },
              }
            : {}),
        })
      }),
    }),
  )
  return makeBook({ id: 'big', assets, gallery, spreads })
}

/** `photos.json` as the writer will write it: every tray id in order, a record for each. */
export interface PhotoListFile {
  version: 1
  bookId: string
  gallery: string[]
  assets: Record<string, Asset>
}

const pick = (assets: Book['assets'], ids: Iterable<string>) =>
  Object.fromEntries(
    [...ids].flatMap((id) => {
      const asset = assets[id]
      return asset === undefined ? [] : [[id, asset] as const]
    }),
  )

/*
 * `serialize.bench.ts`: a page edit of a book with 8,333 tray photos (120 on
 * pages). Before photo-list-write the save wrote the whole book
 * (`serializeBook`, about 2.6 MB); after, it writes the small `book.json`
 * and leaves `photos.json` alone while the tray is the same. Fails when the
 * small file reaches 100 KB.
 */
const PAGE_EDIT_BYTES = 100_000

export async function benchPageEditSave({
  bench,
}: Pick<TestContext, 'bench'>): Promise<void> {
  const big = bigTrayBook(8333, 120)
  const small = JSON.stringify(smallBookJson(big)).length
  if (small >= PAGE_EDIT_BYTES) {
    throw new Error(
      `small book.json ${String(small)} B >= ${String(PAGE_EDIT_BYTES)} B`,
    )
  }
  await bench('before: whole book.json, 8,333 photos', () => {
    JSON.stringify(serializeBook(big))
  }).run()
  await bench('after: small book.json, 8,333 photos', () => {
    JSON.stringify(smallBookJson(big))
  }).run()
}

/**
 * The two files of the split shape (the accepted design's slice A, which
 * photo-list-write ships): `book.json` with the photos it uses and
 * `photoList`, and `photos.json` with the whole tray. Built from the whole
 * serialised book, apart from the app's writer (`smallBookJson` /
 * `photoListFile`), so a test can hold one against the other.
 */
export function splitPhotoList(book: Book): {
  bookJson: Record<string, unknown>
  photosJson: PhotoListFile
} {
  const whole = serializeBook(book) as Book
  const used = new Set(
    // A save without a tray keeps exactly the photos the book shows.
    Object.keys((serializeBook({ ...whole, gallery: [] }) as Book).assets),
  )
  return {
    bookJson: {
      ...whole,
      assets: pick(whole.assets, used),
      gallery: whole.gallery.filter((id) => used.has(id)),
      photoList: { count: whole.gallery.length },
    },
    photosJson: {
      version: 1,
      bookId: whole.id,
      gallery: [...whole.gallery],
      assets: pick(whole.assets, whole.gallery),
    },
  }
}
