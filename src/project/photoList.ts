import {
  removedPhotoMatcher,
  serializeBook,
  spreadFrames,
  type Asset,
  type Book,
} from '../core'
import { assetSchema } from '../core/schema'

/**
 * A book's full tray in a file of its own, `books/<id>/photos.json`. A
 * `book.json` with `photoList: { count }` holds only the photos it uses
 * (pages, local copies, masters, cover, endpapers); the list holds every
 * tray photo, those on pages too. Without the field `book.json` is complete.
 */
export const PHOTO_LIST_VERSION = 1

/** `photos.json` as the load found it: its text, not there, or a read that failed. */
export type PhotoListText =
  { kind: 'read'; text: string } | { kind: 'gone' } | { kind: 'unread' }

/** The file as written: every tray id in order, and a record for each. */
export interface PhotoListFile {
  version: typeof PHOTO_LIST_VERSION
  bookId: string
  gallery: string[]
  assets: Record<string, Asset>
}

/** The rows of a list that passed the check, in its order. */
export interface PhotoListRows {
  gallery: string[]
  assets: Record<string, Asset>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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
 * The list's good rows, or none when the file is not JSON, of another
 * version or of another book. Each row is checked on its own: an id that is
 * not a string, repeats, or has no valid asset record is dropped, never the
 * whole list (and never the book).
 */
export function checkPhotoList(
  text: string,
  bookId: string,
): PhotoListRows | undefined {
  let raw: unknown
  try {
    raw = JSON.parse(text) as unknown
  } catch {
    return undefined
  }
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
  const gallery: string[] = []
  const assets: Record<string, Asset> = {}
  for (const id of raw.gallery as unknown[]) {
    if (
      typeof id !== 'string' ||
      id === '' ||
      id === '__proto__' ||
      Object.hasOwn(assets, id) ||
      !Object.hasOwn(records, id)
    ) {
      continue
    }
    const row = assetSchema.safeParse(records[id])
    if (!row.success) {
      continue
    }
    gallery.push(id)
    assets[id] = row.data
  }
  return { gallery, assets }
}

/**
 * The book with the list's tray: the list's order, then tray photos only
 * `book.json` has. For a photo in both the record of `book.json` wins; a list
 * photo the book removed (`removedPhotos`) is left out unless the book has it.
 */
export function joinPhotoList(book: Book, list: PhotoListRows): Book {
  const matchers = new Map<string, ReturnType<typeof removedPhotoMatcher>>()
  const removed = (asset: Asset): boolean => {
    const { sourceRootId, relativePath } = asset
    if (sourceRootId === undefined || relativePath === undefined) {
      return false
    }
    let matches = matchers.get(sourceRootId)
    if (matches === undefined) {
      matches = removedPhotoMatcher(book, sourceRootId)
      matchers.set(sourceRootId, matches)
    }
    return matches({
      relativePath,
      byteSize: asset.byteSize,
      mtimeMs: asset.mtimeMs,
    })
  }

  const assets: Book['assets'] = { ...book.assets }
  const gallery: string[] = []
  const fromList = new Set<string>()
  for (const id of list.gallery) {
    const record = list.assets[id]
    const own = Object.hasOwn(book.assets, id)
    if (record === undefined || (!own && removed(record))) {
      continue
    }
    gallery.push(id)
    fromList.add(id)
    if (!own) {
      assets[id] = record
    }
  }
  for (const id of book.gallery) {
    if (!fromList.has(id)) {
      gallery.push(id)
    }
  }
  return { ...book, gallery, assets }
}

/** Ids a page, a master, the cover or an endpaper shows. */
function usedAssetIds(book: Book): Set<string> {
  const used = new Set<string>()
  const add = (assetId: string | undefined): void => {
    if (assetId !== undefined) {
      used.add(assetId)
    }
  }
  for (const spread of book.spreads) {
    for (const frame of spreadFrames(spread)) {
      add(frame.assetId)
    }
  }
  for (const parent of book.parents ?? []) {
    for (const frame of parent.frames) {
      add(frame.assetId)
    }
  }
  add(book.cover.front.assetId)
  add(book.cover.spine.assetId)
  add(book.cover.back.assetId)
  add(book.endpapers.front.assetId)
  add(book.endpapers.back.assetId)
  return used
}

/**
 * The two files of the split shape: `book.json` with the photos it uses and
 * `photoList`, and `photos.json` with the whole tray. Nothing writes this yet
 * (photo-list-write); fixtures and tests build the shape with it.
 */
export function splitPhotoList(book: Book): {
  bookJson: Record<string, unknown>
  photosJson: PhotoListFile
} {
  const whole = serializeBook(book) as Book
  const used = usedAssetIds(whole)
  const assets: Record<string, Asset> = {}
  for (const [id, asset] of Object.entries(whole.assets)) {
    if (used.has(id)) {
      assets[id] = asset
    }
  }
  const trayAssets: Record<string, Asset> = {}
  for (const id of whole.gallery) {
    const asset = whole.assets[id]
    if (asset !== undefined) {
      trayAssets[id] = asset
    }
  }
  return {
    bookJson: {
      ...whole,
      assets,
      gallery: whole.gallery.filter((id) => used.has(id)),
      photoList: { count: whole.gallery.length },
    },
    photosJson: {
      version: PHOTO_LIST_VERSION,
      bookId: whole.id,
      gallery: [...whole.gallery],
      assets: trayAssets,
    },
  }
}
