import type { Book as CoreBook } from '../../core'
import { spreadsForPages } from '../../core/pages'
import type { SiteCatalogBook, SiteMeta } from '../../site/siteInput'
import { coverOf, coverPhotoId, type ShelfEntry } from './coverOf'
import type {
  Book,
  Format,
  Photo,
  PhotosById,
  ShelfOwner,
  Spread,
} from './kitShape'
import { makeHrefOf, ownerOf } from './owner'
import { photoOf } from './photos'

/** A page's class by its ratio: under 0.9 portrait, over 1.1 landscape (the entry's `fmt` is not read). */
export function formatOf(trimMm: SiteCatalogBook['trimMm']): Format {
  const ratio = trimMm.w / trimMm.h
  if (ratio < 0.9) return 'portrait'
  return ratio > 1.1 ? 'landscape' : 'square'
}

/** The views of an opened book: its title, each spread, its end. */
export function viewsOf(spreadCount: number): number {
  return 1 + spreadCount + 1
}

/**
 * The views of a book not opened yet, from the catalog's page count (`pagesOf` read back): the kit's `Book.views`,
 * so the book held ajar on the shelf fans as many leaves as an opened one.
 */
export function shelvedViewsOf(pageCount: number): number {
  return viewsOf(
    pageCount <= 1 ? Math.max(0, pageCount) : spreadsForPages(pageCount),
  )
}

const BOOK_KEY = /(?:^|\/)books\/([0-9a-f]{16})\/?$/

/** The page's key (the 16 hex of `books/<key>/`); a sample entry's own id. */
export function slugOf(entry: SiteCatalogBook): string {
  return BOOK_KEY.exec(entry.href)?.[1] ?? entry.id
}

interface Shelved {
  book: Book
  /** The cover's picture, when the entry has one. */
  photo: Photo | undefined
}

function shelve(entry: ShelfEntry): Shelved {
  const slug = slugOf(entry)
  const cover = coverOf(entry, slug, entry.paper)
  const photo =
    entry.cover === null
      ? undefined
      : photoOf(coverPhotoId(slug), entry.cover, entry.paper)
  const book: Book = {
    slug,
    title: entry.title,
    year: entry.year,
    note: '',
    format: formatOf(entry.trimMm),
    page: { w: entry.trimMm.w / 10, h: entry.trimMm.h / 10 },
    seed: 0,
    captions: {},
    photos:
      photo === undefined
        ? {}
        : {
            [photo.id]: {
              ratio: photo.ratio,
              focus: photo.focus,
              span: undefined,
            },
          },
    spreads: [],
    nextSpread: 0,
    cover,
    color: entry.spine.cloth,
    ink: entry.spine.ink,
    pageCount: entry.pageCount,
    views: shelvedViewsOf(entry.pageCount),
    singleEnds: true,
  }
  return { book, photo }
}

/** A catalog entry as the kit's `Book`: spreads stay empty until it is opened. */
export function bookOf(entry: ShelfEntry): Book {
  return shelve(entry).book
}

/** The opened book's spreads: one per product spread, its id and photos, on the book's paper. */
export function spreadsOf(book: CoreBook, entry: SiteCatalogBook): Spread[] {
  return book.spreads.map((spread) => ({
    id: spread.id,
    layout: '',
    label: '',
    cls: 'bleed',
    photoIds: spread.frames.flatMap((frame) =>
      frame.assetId === undefined ? [] : [frame.assetId],
    ),
    slots: [],
    ground: entry.paper,
  }))
}

/** What `mountShelf` takes of a published catalog, in the catalog's order (newest first). */
export interface ShelfData {
  books: Book[]
  owner: ShelfOwner
  photosById: PhotosById
  seriesBySlug: Record<string, never>
  creditOf: (book: Book) => string
  start: { credits: false }
  makeHref?: string
}

/**
 * The shelf of a published catalog; no photo credits on a real site.
 * `appOrigin`: the origin of the app that wrote the site, `''` when unknown.
 */
export function shelfDataOf(
  site: SiteMeta,
  entries: readonly ShelfEntry[],
  appOrigin: string,
): ShelfData {
  const shelved = entries.map(shelve)
  const makeHref = makeHrefOf(appOrigin)
  return {
    books: shelved.map(({ book }) => book),
    owner: ownerOf(site),
    photosById: Object.fromEntries(
      shelved.flatMap(({ photo }) =>
        photo ? [[photo.id, photo] as const] : [],
      ),
    ),
    seriesBySlug: {},
    creditOf: () => '',
    start: { credits: false },
    ...(makeHref === null ? {} : { makeHref }),
  }
}
