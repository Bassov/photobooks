import {
  dropDeadAssetRefs,
  removedPhotoMatcher,
  serializeBook,
  type Asset,
  type Book,
} from '../core'
import { ownAssetIds } from '../core/ownAssets'
import { assetSchema } from '../core/schema'

/**
 * A book's full tray in a file of its own, `books/<id>/photos.json`
 * (`{ version: 1, bookId, gallery, assets }`). A `book.json` with
 * `photoList: { count }` holds only the photos it uses (pages, local copies,
 * masters, cover, endpapers); the list holds every tray photo, those on
 * pages too, so placing a photo never changes it. Without the field
 * `book.json` is complete.
 */
const PHOTO_LIST_VERSION = 1

/** `photos.json` as written: every tray id in order, a record for each. */
export interface PhotoListFile {
  version: typeof PHOTO_LIST_VERSION
  bookId: string
  gallery: string[]
  assets: Record<string, Asset>
}

/** The book's whole tray as `photos.json` (written only when the tray changed). */
export function photoListFile(book: Book): PhotoListFile {
  const rows = book.gallery.flatMap((id) => {
    const asset = book.assets[id]
    return asset === undefined ? [] : [[id, asset] as const]
  })
  return {
    version: PHOTO_LIST_VERSION,
    bookId: book.id,
    gallery: rows.map(([id]) => id),
    // `fromEntries` defines each id as an own key, whatever its name.
    assets: Object.fromEntries(rows),
  }
}

/** Photos whose records `photoListText` writes per task. */
const LIST_TEXT_SLICE = 1000

/** A macrotask: the page paints and takes input between two slices. */
function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

/**
 * `JSON.stringify(photoListFile(book))`, the same file once parsed: a list of
 * more than `LIST_TEXT_SLICE` photos is written `LIST_TEXT_SLICE` records per
 * task. A big folder's list (8,333 records) in one call held the main thread
 * longer than a frame at each save of its read (big-folder-4x-longest-task).
 * `book` is a snapshot: nothing of it changes between the slices.
 */
export async function photoListText(book: Book): Promise<string> {
  const file = photoListFile(book)
  // a list of one slice is written at once, in the one task of its call
  const head = JSON.stringify({
    version: file.version,
    bookId: file.bookId,
    gallery: file.gallery,
  })
  const rows = Object.entries(file.assets)
  const parts: string[] = []
  for (let at = 0; at < rows.length; at += LIST_TEXT_SLICE) {
    if (at > 0) {
      await nextTask()
    }
    const slice = Object.fromEntries(rows.slice(at, at + LIST_TEXT_SLICE))
    // `{` and `}` off: the slices join into one object
    parts.push(JSON.stringify(slice).slice(1, -1))
  }
  return `${head.slice(0, -1)},"assets":{${parts.join(',')}}}`
}

/**
 * The small `book.json`: a whole version 11 book with only the photos it
 * uses (pages, local copies, masters, cover, endpapers), those of them in the
 * tray as its `gallery` in tray order, and `photoList: { count }`. An older
 * app opens it as a book with a tray of only those photos.
 *
 * Two kinds of unplaced tray photo stay in it too: `keep`, the tray ids
 * `photos.json` does not hold while the list is not rewritten (a list lost or
 * short at load), and a photo that matches a `removedPhotos` row (a twin of a
 * removed file), which the join would leave out of the list.
 */
export function smallBookJson(
  book: Book,
  keep: ReadonlySet<string> = new Set(),
): Record<string, unknown> {
  // A book serialised without its tray keeps exactly the photos it shows.
  const used = serializeBook({ ...book, gallery: [] }) as Book
  const removed = removedPhotoTest(book)
  const assets = used.assets
  const gallery: string[] = []
  for (const id of book.gallery) {
    if (Object.hasOwn(used.assets, id)) {
      gallery.push(id)
      continue
    }
    const asset = Object.hasOwn(book.assets, id) ? book.assets[id] : undefined
    if (asset !== undefined && (keep.has(id) || removed(asset))) {
      gallery.push(id)
      assets[id] = structuredClone(asset)
    }
  }
  return {
    ...used,
    gallery,
    assets,
    photoList: { count: book.gallery.length },
  }
}

const assetIds = new WeakMap<Book['assets'], readonly string[]>()

/**
 * The ids of an assets map, listed once per map in one native pass: a map is
 * never changed in place (every edit of a photo record copies it), so an edit
 * that leaves the photos alone keeps the map and its ids.
 */
function assetIdsOf(assets: Book['assets']): readonly string[] {
  let ids = assetIds.get(assets)
  if (ids === undefined) {
    ids = Object.keys(assets)
    assetIds.set(assets, ids)
  }
  return ids
}

/**
 * The assets a book without its tray shows (`withOwnAssetsOnly`), in the
 * map's own order: the ids come from the pages and are kept in that order by
 * one native pass, so no callback or object of ours runs per tray photo,
 * neither in an edit at 8,333 photos nor for a new map per batch of a folder
 * read (the edit's budget, the first-photo budget).
 */
function usedAssets(lean: Book): Partial<Record<string, Asset>> {
  const own = ownAssetIds(lean)
  const ids = assetIdsOf(lean.assets).filter(own.has.bind(own))
  // `fromEntries` defines each id as an own key, whatever its name.
  return Object.fromEntries(ids.map((id) => [id, lean.assets[id]]))
}

/**
 * `JSON.stringify(smallBookJson(book))` without its copies: the text is all
 * the edit journal keeps, so nothing needs a clone (the edit's budget).
 */
export function smallBookText(book: Book): string {
  const lean = dropDeadAssetRefs({ ...book, gallery: [] }).book
  // No removed rows (the usual book): no tray photo is kept for one.
  const removed =
    (book.removedPhotos ?? []).length > 0 ? removedPhotoTest(book) : null
  const assets = usedAssets(lean)
  const usedIds = new Set(Object.keys(assets))
  return JSON.stringify({
    ...lean,
    gallery:
      removed === null
        ? // The tray in one native pass (no callback of ours per photo: the edit's budget).
          book.gallery.filter(usedIds.has.bind(usedIds))
        : keptGallery(book, usedIds, removed, assets),
    assets,
    photoList: { count: book.gallery.length },
  })
}

/** The tray ids a small book keeps when it has removed rows; their assets go into `assets`. */
function keptGallery(
  book: Book,
  usedIds: ReadonlySet<string>,
  removed: (asset: Asset) => boolean,
  assets: Partial<Record<string, Asset>>,
): string[] {
  const gallery: string[] = []
  for (const id of book.gallery) {
    if (usedIds.has(id)) {
      gallery.push(id)
      continue
    }
    const asset = Object.hasOwn(book.assets, id) ? book.assets[id] : undefined
    if (asset !== undefined && removed(asset)) {
      gallery.push(id)
      assets[id] = asset
    }
  }
  return gallery
}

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

/** Two asset records with the same fields and values (key order aside). */
export function sameRecord(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => sameRecord(x, b[i]))
  }
  if (!isRecord(a) || !isRecord(b)) {
    return false
  }
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && sameRecord(a[key], b[key]))
  )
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

/** Whether a photo's file matches a `removedPhotos` row of `book`. */
function removedPhotoTest(book: Book): (asset: Asset) => boolean {
  const roots = new Set((book.removedPhotos ?? []).map((r) => r.sourceRootId))
  // The matcher is picked by comparing roots, never looked up by a key the
  // list supplies (a list row's `sourceRootId` must not choose what is called).
  const matchers = [...roots].map((root) => ({
    root,
    match: removedPhotoMatcher(book, root),
  }))
  return (asset) => {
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
}

/**
 * The book with the list's tray: the list's order, then tray photos only
 * `book.json` has. For a photo in both the record of `book.json` wins; a list
 * photo the book removed (`removedPhotos`) is left out unless the book has it.
 */
export function joinPhotoList(book: Book, rows: readonly PhotoListRow[]): Book {
  const removed = removedPhotoTest(book)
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
