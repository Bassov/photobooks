import {
  pagesOf,
  placementsOfAsset,
  planFillBook,
  type Book,
} from '../../../core'
import {
  deriveGalleryView,
  type GallerySortKey,
} from '../../../editor/galleryView'
import type { TrayPhoto, TraySort } from '../../kitFrame'

/** A tile with no size yet stands as a 3 : 2 landscape. */
const NO_RATIO = 1.5

/** The photo's place in the strip when it carries no time: after every dated one. */
const UNDATED = Number.MAX_SAFE_INTEGER

/** What the tray reads of a photo beside the book (today's stores). */
export interface TraySource {
  name: (id: string) => string
  timeMs: (id: string) => number | null
  lowRes: (id: string) => boolean
  missing: (id: string) => boolean
  /** What a photo's name, size and time are read from beside its asset record (its session meta): an entry made
   *  from the same record and the same stamp is kept unread under the same source ({@link trayPhotoKeeper}). */
  stamp?: (id: string) => unknown
}

/** The photos in a frame of a spread. The cover, its spine, the endpapers and the masters are not counted (plan
 *  §7.4): a photo only there stays unplaced in the tray. */
export function spreadPlacedIds(spreads: Book['spreads']): ReadonlySet<string> {
  const placed = new Set<string>()
  for (const spread of spreads) {
    for (const frame of spread.frames) {
      if (frame.assetId !== undefined) placed.add(frame.assetId)
    }
  }
  return placed
}

/** Width over height as the photo is seen (EXIF 5–8 turn it a quarter). */
export function photoRatio(book: Book, id: string): number {
  const asset = book.assets[id]
  if (asset?.widthPx === undefined || asset.heightPx === undefined)
    return NO_RATIO
  return (asset.orientation ?? 1) >= 5
    ? asset.heightPx / asset.widthPx
    : asset.widthPx / asset.heightPx
}

/** The photo's file name as the tray says it (M324): the session's name, queued or landed; before it is known, the
 *  last part of the asset's path; the asset id only when it has neither. The making's `Reading photos <name>` line
 *  reads it, so a name still queued never shows as `sample-01`. */
export function trayFileName(
  book: Book,
  id: string,
  sessionName: string | undefined,
): string {
  if (sessionName !== undefined && sessionName !== '') return sessionName
  const path = book.assets[id]?.relativePath ?? ''
  return path.slice(path.lastIndexOf('/') + 1) || id
}

/** One gallery photo as the kit's tray photo. */
function trayPhoto(
  book: Book,
  id: string,
  placed: boolean,
  source: TraySource,
): TrayPhoto {
  const file = source.name(id)
  return {
    id,
    file,
    // the photo's description when it carries one (the kit's sample does), else its file name
    alt: book.assets[id]?.meta?.title ?? file,
    ratio: photoRatio(book, id),
    placed,
    lowRes: source.lowRes(id),
    taken: source.timeMs(id) ?? UNDATED,
    // the tile reads its picture from the thumb cache itself (`TrayHost`'s `pictures`)
    src: '',
    missing: source.missing(id),
  }
}

/** The book's gallery as the kit's tray photos, in added order (the kit sorts and filters). */
export function trayPhotos(
  book: Book,
  placed: ReadonlySet<string>,
  source: TraySource,
): TrayPhoto[] {
  return book.gallery.map((id) => trayPhoto(book, id, placed.has(id), source))
}

/** Two tray photos that read the same, field by field (`src` is always empty). */
function samePhoto(a: TrayPhoto, b: TrayPhoto): boolean {
  return (
    a.file === b.file &&
    a.alt === b.alt &&
    a.ratio === b.ratio &&
    a.placed === b.placed &&
    a.lowRes === b.lowRes &&
    a.taken === b.taken &&
    a.missing === b.missing
  )
}

/** What a kept tray photo was made from. */
interface Kept {
  asset: Book['assets'][string] | undefined
  stamp: unknown
  photo: TrayPhoto
}

/** A kept entry made from the photo's present asset record, stamp and placed mark. */
function keeps(
  was: Kept,
  book: Book,
  id: string,
  placed: ReadonlySet<string>,
  source: TraySource,
): boolean {
  return (
    was.asset === book.assets[id] &&
    was.stamp === source.stamp?.(id) &&
    was.photo.placed === placed.has(id)
  )
}

/** The photo made again, the kept one when it reads the same; `kept` holds it after. */
function remake(
  was: Kept | undefined,
  book: Book,
  id: string,
  placed: ReadonlySet<string>,
  source: TraySource,
  kept: Map<string, Kept>,
): TrayPhoto {
  const asset = book.assets[id]
  const stamp = source.stamp?.(id)
  // the same record under another source or stamp: read the source's marks first, make nothing while they are the
  // same
  if (
    was !== undefined &&
    was.asset === asset &&
    readsSame(was.photo, id, placed, source)
  ) {
    was.stamp = stamp
    return was.photo
  }
  const made = trayPhoto(book, id, placed.has(id), source)
  if (was === undefined) {
    kept.set(id, { asset, stamp, photo: made })
    return made
  }
  was.asset = asset
  was.stamp = stamp
  if (!samePhoto(was.photo, made)) was.photo = made
  return was.photo
}

/** A photo made from the same asset record whose name, marks and time read as `source` says now. */
function readsSame(
  photo: TrayPhoto,
  id: string,
  placed: ReadonlySet<string>,
  source: TraySource,
): boolean {
  return (
    photo.placed === placed.has(id) &&
    photo.missing === source.missing(id) &&
    photo.lowRes === source.lowRes(id) &&
    photo.taken === (source.timeMs(id) ?? UNDATED) &&
    photo.file === source.name(id)
  )
}

/**
 * `trayPhotos` that derives only the photos that changed (tray-derives-changed-photos): while a folder is read each
 * portion, each landed size and each landed thumb used to make every entry of thousands again, and the list compared
 * field by field then was most of the import's busy time and garbage. An entry whose asset record and placed mark are
 * the ones it was made from, under the same `source`, is kept as it is, unread; any other is made again and kept
 * when it reads the same. With no entry changed and the same order the list itself is the one given before.
 */
export function trayPhotoKeeper(): (
  book: Book,
  placed: ReadonlySet<string>,
  source: TraySource,
) => readonly TrayPhoto[] {
  // kept entries are patched in place: an unchanged photo costs no allocation (the gate's GC frame was this garbage)
  const kept = new Map<string, Kept>()
  let keptSource: TraySource | null = null
  // no list given before: the first call makes its own
  let list: readonly TrayPhoto[] = Array.of<TrayPhoto>()
  return (book, placed, source) => {
    const sameSource = source === keptSource
    keptSource = source
    const { gallery } = book
    // the new list, begun only at the first entry that is not the one given before
    let photos: TrayPhoto[] | null =
      gallery.length === list.length ? null : list.slice(0, 0)
    for (let i = 0; i < gallery.length; i += 1) {
      const id = gallery[i] ?? ''
      const was = kept.get(id)
      const photo =
        was !== undefined && sameSource && keeps(was, book, id, placed, source)
          ? was.photo
          : remake(was, book, id, placed, source, kept)
      if (photos === null && photo !== list[i]) photos = list.slice(0, i)
      photos?.push(photo)
    }
    if (photos === null) return list
    // photos taken out of the gallery are forgotten
    if (kept.size > gallery.length) {
      const now = new Set(gallery)
      for (const id of kept.keys()) if (!now.has(id)) kept.delete(id)
    }
    list = photos
    return list
  }
}

/** The first photo `Fill empty frames` would place in added order (unplaced, its file there), or null: the fill
 *  check reads only this one, so the whole fill order is worked out on the press, not on every book change. */
export function firstFillPhoto(
  book: Book,
  placed: ReadonlySet<string>,
  source: Pick<TraySource, 'missing'>,
): string | null {
  return (
    book.gallery.find((id) => !placed.has(id) && !source.missing(id)) ?? null
  )
}

/** `Fill empty frames`: the unplaced photos whose files are there, in the tray's present order. */
export function fillOrder(
  book: Book,
  placed: ReadonlySet<string>,
  sort: TraySort,
  source: Pick<TraySource, 'name' | 'timeMs' | 'missing'>,
): readonly string[] {
  // the kit's sort keys in the product's words (Spec rd-prod-w2 §8)
  const gallerySort: Record<TraySort, GallerySortKey> = {
    added: 'added',
    taken: 'captured',
    file: 'name',
  }
  return deriveGalleryView(
    book.gallery,
    { sort: gallerySort[sort], unplacedOnly: true },
    {
      name: source.name,
      timeMs: source.timeMs,
      isPlaced: (id) => placed.has(id) || source.missing(id),
    },
  )
}

/** The sort the kit's tray shows, read off its chip (`Sort: Date taken`) under `root`; `added` without one. */
export function traySortIn(
  root: ParentNode,
  sorts: readonly { id: TraySort; label: string }[],
): TraySort {
  const label = root
    .querySelector('[aria-label^="Sort: "]')
    ?.getAttribute('aria-label')
  return sorts.find((s) => label === `Sort: ${s.label}`)?.id ?? 'added'
}

/** A frame of a spread holding the photo. */
export interface SpreadFrame {
  spreadId: string
  frameId: string
}

/** The tick's jump (today's `jumpToPlacement` places, spreads only): the photo's next frame after the picked one,
 *  in the book's order, wrapping; the first when the picked one is not one of them. Null when no spread holds it. */
export function nextSpreadFrame(
  book: Book,
  assetId: string,
  picked: { spreadId: string | null; frameId: string | null },
): SpreadFrame | null {
  const frames: SpreadFrame[] = []
  for (const place of placementsOfAsset(book, assetId)) {
    if (place.kind === 'frame') {
      frames.push({ spreadId: place.spreadId, frameId: place.frameId })
    }
  }
  const at = frames.findIndex(
    (f) => f.spreadId === picked.spreadId && f.frameId === picked.frameId,
  )
  return frames[(at + 1) % frames.length] ?? null
}

/** The page limit of the tray's fill: the pages the book has, so the fill adds no spread (fill-adds-no-pages; the
 *  kit's `bookFill`). */
export function fillPages(book: Book): number {
  return pagesOf(book.spreads.length)
}

/** Why `Fill empty frames` does nothing (the kit's words), or null when it places photos: `first`, the first photo a
 *  fill would place (`firstFillPhoto`), finds an empty frame on the pages the book has (no spread is added). */
export function fillOff(book: Book, first: string | null): string | null {
  if (first === null) return 'Every photo is placed'
  return planFillBook(book, [first], fillPages(book)).intoFrames === 0
    ? 'No empty frames in the book'
    : null
}
