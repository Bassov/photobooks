import { removedPhotoMatcher, type Asset, type Book } from '../core'
import { assetSchema } from '../core/schema'

/**
 * A book's full tray in a file of its own, `books/<id>/photos.json`
 * (`{ version: 1, bookId, gallery, assets }`). A `book.json` with
 * `photoList: { count }` holds only the photos it uses (pages, local copies,
 * masters, cover, endpapers); the list holds every tray photo, those on
 * pages too. Without the field `book.json` is complete. This side only
 * reads it; nothing writes it yet (photo-list-write).
 */
const PHOTO_LIST_VERSION = 1

const listLostAtLoad = new WeakSet<Book>()

/** Remember that `book` names a photo list the load could not use (gone, not JSON, of another version or book). */
export function noteListLostOnLoad(book: Book): void {
  listLostAtLoad.add(book)
}

/** Whether `book` came out of a load whose photo list was lost: the book opened from `book.json` alone. */
export function listLostOnLoad(book: Book): boolean {
  return listLostAtLoad.has(book)
}

/** `photos.json` as the load found it: its text, not there, or a read that failed. */
export type PhotoListText =
  { kind: 'read'; text: string } | { kind: 'gone' } | { kind: 'unread' }

/** One tray photo of a list that passed the check. */
export interface PhotoListRow {
  id: string
  asset: Asset
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseJson(text: string): unknown {
  let parsed: unknown
  try {
    parsed = JSON.parse(text) as unknown
  } catch {
    // Not JSON: no list.
  }
  return parsed
}

/**
 * Whether `book.json` text may name a list, before any parse: the main
 * thread reads `photos.json` only then (a leftover list beside a book an
 * older app saved whole is not read). A false hit costs one ignored read.
 */
export function mayHavePhotoList(bookText: string): boolean {
  return bookText.includes('"photoList"')
}

/** Whether a parsed `book.json` says its full tray is in `photos.json`. */
export function hasPhotoList(raw: unknown): boolean {
  return isRecord(raw) && isRecord(raw.photoList)
}

/**
 * The list's good rows in its order, or none when the file is not JSON, of
 * another version or of another book. Each row is checked on its own: an id
 * that is not a string, repeats, or has no valid asset record is dropped,
 * never the whole list (and never the book).
 */
export function checkPhotoList(
  text: string,
  bookId: string,
): PhotoListRow[] | undefined {
  const raw = parseJson(text)
  if (
    !isRecord(raw) ||
    raw.version !== PHOTO_LIST_VERSION ||
    raw.bookId !== bookId ||
    !Array.isArray(raw.gallery) ||
    !isRecord(raw.assets)
  ) {
    return undefined
  }
  const records = raw.assets
  const seen = new Set<string>()
  const rows: PhotoListRow[] = []
  for (const id of raw.gallery as unknown[]) {
    if (
      typeof id !== 'string' ||
      id === '' ||
      id === '__proto__' ||
      seen.has(id) ||
      !Object.hasOwn(records, id)
    ) {
      continue
    }
    const record = assetSchema.safeParse(records[id])
    if (record.success) {
      seen.add(id)
      rows.push({ id, asset: record.data })
    }
  }
  return rows
}

/**
 * The book with the list's tray: the list's order, then tray photos only
 * `book.json` has. For a photo in both the record of `book.json` wins; a list
 * photo the book removed (`removedPhotos`) is left out unless the book has it.
 */
export function joinPhotoList(book: Book, rows: readonly PhotoListRow[]): Book {
  const roots = new Set((book.removedPhotos ?? []).map((r) => r.sourceRootId))
  // The matcher is picked by comparing roots, never looked up by a key the
  // list supplies (a list row's `sourceRootId` must not choose what is called).
  const matchers = [...roots].map((root) => ({
    root,
    match: removedPhotoMatcher(book, root),
  }))
  const removed = (asset: Asset): boolean => {
    // No removed row has an empty path: a photo without a file matches none.
    const relativePath = asset.relativePath ?? ''
    return matchers.some(
      ({ root, match }) =>
        root === asset.sourceRootId &&
        match({
          relativePath,
          byteSize: asset.byteSize,
          mtimeMs: asset.mtimeMs,
        }),
    )
  }

  const assets: Book['assets'] = { ...book.assets }
  const gallery: string[] = []
  const fromList = new Set<string>()
  for (const { id, asset } of rows) {
    const own = Object.hasOwn(book.assets, id)
    if (!own && removed(asset)) {
      continue
    }
    gallery.push(id)
    fromList.add(id)
    if (!own) {
      assets[id] = asset
    }
  }
  for (const id of book.gallery) {
    if (!fromList.has(id)) {
      gallery.push(id)
    }
  }
  return { ...book, gallery, assets }
}
