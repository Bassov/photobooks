import { placementsOfAsset, type Book } from '../../../core'
import {
  deriveGalleryView,
  type GallerySortKey,
} from '../../../editor/galleryView'
import type { TrayPhoto, TraySort } from '../../kitFrame'

/** The kit's sort keys in the product's words (Spec rd-prod-w2 §8): `Date taken` is today's `captured`,
 *  `File name` today's `name`. */
export const GALLERY_SORT: Readonly<Record<TraySort, GallerySortKey>> = {
  added: 'added',
  taken: 'captured',
  file: 'name',
}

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
  thumb: (id: string) => string | undefined
}

/** The photos in a frame of a spread. The cover, its spine, the endpapers and the masters are not counted (plan
 *  §7.4): a photo only there stays unplaced in the tray. */
export function spreadPlacedIds(book: Book): ReadonlySet<string> {
  const placed = new Set<string>()
  for (const spread of book.spreads) {
    for (const frame of spread.frames) {
      if (frame.assetId !== undefined) placed.add(frame.assetId)
    }
  }
  return placed
}

/** Width over height as the photo is seen (EXIF 5–8 turn it a quarter). */
export function photoRatio(book: Book, id: string): number {
  const asset = book.assets[id]
  const w = asset?.widthPx
  const h = asset?.heightPx
  if (w === undefined || h === undefined) return NO_RATIO
  return (asset?.orientation ?? 1) >= 5 ? h / w : w / h
}

/** The book's gallery as the kit's tray photos, in added order (the kit sorts and filters). */
export function trayPhotos(
  book: Book,
  placed: ReadonlySet<string>,
  source: TraySource,
): TrayPhoto[] {
  const ids = deriveGalleryView(
    book.gallery,
    { unplacedOnly: false },
    {
      name: source.name,
      timeMs: source.timeMs,
      isPlaced: (id) => placed.has(id),
    },
  )
  return ids.map((id) => {
    const file = source.name(id)
    return {
      id,
      file,
      alt: file,
      ratio: photoRatio(book, id),
      placed: placed.has(id),
      lowRes: source.lowRes(id),
      taken: source.timeMs(id) ?? UNDATED,
      src: source.thumb(id) ?? '',
      missing: source.missing(id),
    }
  })
}

/** `Fill empty frames`: the unplaced photos whose files are there, in the tray's present order. */
export function fillOrder(
  book: Book,
  placed: ReadonlySet<string>,
  sort: TraySort,
  source: Pick<TraySource, 'name' | 'timeMs' | 'missing'>,
): readonly string[] {
  return deriveGalleryView(
    book.gallery,
    { sort: GALLERY_SORT[sort], unplacedOnly: true },
    {
      name: source.name,
      timeMs: source.timeMs,
      isPlaced: (id) => placed.has(id) || source.missing(id),
    },
  )
}

/** The kit's sort from its chip's label (`Sort: Date taken`); `added` when there is none. */
export function sortFromLabel(
  label: string | null | undefined,
  sorts: readonly { id: TraySort; label: string }[],
): TraySort {
  const words = label?.replace(/^Sort: /, '')
  return sorts.find((s) => s.label === words)?.id ?? 'added'
}

/** A frame of a spread holding the photo. */
export interface SpreadFrame {
  spreadId: string
  frameId: string
}

/** The tick's jump (today's `jumpToPlacement` places, spreads only): the photo's next frame after `last`, in the
 *  book's order, wrapping; the first when `last` is not one of them. Null when no spread holds it. */
export function nextSpreadFrame(
  book: Book,
  assetId: string,
  last: SpreadFrame | null,
): SpreadFrame | null {
  const frames: SpreadFrame[] = []
  for (const place of placementsOfAsset(book, assetId)) {
    if (place.kind === 'frame') {
      frames.push({ spreadId: place.spreadId, frameId: place.frameId })
    }
  }
  const at =
    last === null
      ? -1
      : frames.findIndex(
          (f) => f.spreadId === last.spreadId && f.frameId === last.frameId,
        )
  return frames[(at + 1) % frames.length] ?? null
}

/** Why `Fill empty frames` does nothing (the kit's words), or null when it places photos. */
export function fillOff(usable: number, fits: number): string | null {
  if (usable === 0) return 'Every photo is placed'
  if (fits === 0) return 'No empty frames in the book'
  return null
}
