import { placementsOfAsset, planFillBook, type Book } from '../../../core'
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

/** The book's gallery as the kit's tray photos, in added order (the kit sorts and filters). */
export function trayPhotos(
  book: Book,
  placed: ReadonlySet<string>,
  source: TraySource,
): TrayPhoto[] {
  return book.gallery.map((id) => {
    const file = source.name(id)
    return {
      id,
      file,
      // the photo's description when it carries one (the kit's sample does), else its file name
      alt: book.assets[id]?.meta?.title ?? file,
      ratio: photoRatio(book, id),
      placed: placed.has(id),
      lowRes: source.lowRes(id),
      taken: source.timeMs(id) ?? UNDATED,
      // the tile reads its picture from the thumb cache itself (`TrayHost`'s `pictures`)
      src: '',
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

/** Why `Fill empty frames` does nothing (the kit's words), or null when it places photos: the first of `usable`
 *  finds an empty frame or a new spread within `maxPages`. */
export function fillOff(
  book: Book,
  usable: readonly string[],
  maxPages: number,
): string | null {
  if (usable.length === 0) return 'Every photo is placed'
  const plan = planFillBook(book, usable.slice(0, 1), maxPages)
  return plan.intoFrames === 0 && plan.onNewSpreads === 0
    ? 'No empty frames in the book'
    : null
}
