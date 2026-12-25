import {
  SPINE_WIDTH_MAX_MM,
  SPINE_WIDTH_MIN_MM,
  type Book,
  type Cover,
  type CoverPanel,
  type CoverPrint,
  type CoverStyle,
  type Endpapers,
} from './schema'
import { MAX_CROP_ZOOM } from './geometry/cropRect'
import { omitKey } from './omitKey'

/** The cover's ink, the light tone that stands in for it on a dark ground, and white (`coverTone.ts`). */
export const COVER_INK = '#121311'
export const COVER_ON_INK = '#f4f5f1'
export const COVER_WHITE = '#ffffff'
/** The kit's `--yellow` (tokens.css): *Photo with a title band*'s back dot (`coverBack`). */
export const COVER_YELLOW = '#ffd400'

/** Kit cover defaults: serif italic title, paper-white back, printed matte. */
export function defaultCoverStyle(): CoverStyle {
  return {
    titleFont: 'serif-italic',
    // Drawn only for a manual spine (`cover.print`); see `bookCoverGeometry`.
    spineWidthMm: 12,
    spineDirection: 'top-to-bottom',
    // The kit canvas paints the back charcoal (`--cover-back`).
    backFill: '#3e3c3b',
    material: 'printed',
    finish: 'matte',
  }
}

/** A new book's cover text is its title on the front, spine and back (kit `blankExtras`). */
export function defaultCover(title: string): Cover {
  return {
    front: { text: title },
    spine: { text: title },
    back: { text: title },
    style: defaultCoverStyle(),
    print: defaultCoverPrint(),
  }
}

/** Spine width comes from the print profile until the user sets it. */
export function defaultCoverPrint(): CoverPrint {
  return { spineWidthSource: 'profile' }
}

export function defaultEndpapers(): Endpapers {
  return { front: {}, back: {} }
}

export type CoverPanelName = 'front' | 'spine' | 'back'

/** Merge a style patch; spine width is clamped, no change returns the same book. */
export function setCoverStyle(book: Book, patch: Partial<CoverStyle>): Book {
  const next: CoverStyle = { ...book.cover.style, ...patch }
  next.spineWidthMm = Math.min(
    SPINE_WIDTH_MAX_MM,
    Math.max(SPINE_WIDTH_MIN_MM, next.spineWidthMm),
  )
  const same = (Object.keys(next) as (keyof CoverStyle)[]).every(
    (key) => next[key] === book.cover.style[key],
  )
  return same ? book : { ...book, cover: { ...book.cover, style: next } }
}

/** Put a gallery photo on an endpaper (both when `settings.endpapers.same`). */
export function setEndpaperPhoto(
  book: Book,
  side: 'front' | 'back',
  assetId: string | undefined,
): Book {
  if (
    assetId !== undefined &&
    (!book.gallery.includes(assetId) || !(assetId in book.assets))
  ) {
    return book
  }
  const paper = (): Endpapers['front'] =>
    assetId === undefined
      ? {}
      : { assetId, crop: { zoom: 1, center: { x: 0.5, y: 0.5 } } }
  const sides: ('front' | 'back')[] = book.settings.endpapers.same
    ? ['front', 'back']
    : [side]
  const endpapers = { ...book.endpapers }
  let changed = false
  for (const key of sides) {
    if (endpapers[key].assetId !== assetId) {
      endpapers[key] = paper()
      changed = true
    }
  }
  return changed ? { ...book, endpapers } : book
}

export function setEndpapersEnabled(book: Book, enabled: boolean): Book {
  if (book.settings.endpapers.enabled === enabled) {
    return book
  }
  return {
    ...book,
    settings: {
      ...book.settings,
      endpapers: { ...book.settings.endpapers, enabled },
    },
  }
}

/** Turning "same" on copies the front endpaper to the back. */
export function setEndpapersSame(book: Book, same: boolean): Book {
  if (book.settings.endpapers.same === same) {
    return book
  }
  const next: Book = {
    ...book,
    settings: {
      ...book.settings,
      endpapers: { ...book.settings.endpapers, same },
    },
  }
  return same
    ? { ...next, endpapers: { ...next.endpapers, back: next.endpapers.front } }
    : next
}

/** Book default page color; `undefined` restores the paper default. */
export function setPageColor(book: Book, color: string | undefined): Book {
  if (book.settings.pageColor === color) {
    return book
  }
  const rest = omitKey(book.settings, 'pageColor')
  return {
    ...book,
    settings: color === undefined ? rest : { ...rest, pageColor: color },
  }
}

/** Replace one panel's text; the same text returns the same book. */
export function setCoverText(
  book: Book,
  panel: CoverPanelName,
  text: string,
): Book {
  if (book.cover[panel].text === text) {
    return book
  }
  return {
    ...book,
    cover: { ...book.cover, [panel]: { ...book.cover[panel], text } },
  }
}

/** Put a gallery photo on the front cover: centered cover crop. */
export function setCoverPhoto(book: Book, assetId: string): Book {
  if (!book.gallery.includes(assetId) || !(assetId in book.assets)) {
    return book
  }
  if (book.cover.front.assetId === assetId) {
    return book
  }
  return {
    ...book,
    cover: {
      ...book.cover,
      front: {
        ...book.cover.front,
        assetId,
        crop: { zoom: 1, center: { x: 0.5, y: 0.5 } },
      },
    },
  }
}

type PhotoCrop = NonNullable<CoverPanel['crop']>

function unit(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/**
 * A crop as `setCrop` stores a frame's: zoom and centre clamped, turns mod 4,
 * angle in ±45; zero turns / angle and false flips stay absent.
 */
function normalCrop(crop: PhotoCrop): PhotoCrop {
  const quarterTurns = (((crop.quarterTurns ?? 0) % 4) + 4) % 4
  const straightenDeg = Math.min(45, Math.max(-45, crop.straightenDeg ?? 0))
  return {
    zoom: Math.min(MAX_CROP_ZOOM, Math.max(1, crop.zoom)),
    center: { x: unit(crop.center.x), y: unit(crop.center.y) },
    ...(quarterTurns === 0 ? {} : { quarterTurns }),
    ...(straightenDeg === 0 ? {} : { straightenDeg }),
    ...(crop.flipH === true ? { flipH: true } : {}),
    ...(crop.flipV === true ? { flipV: true } : {}),
  }
}

function sameCrop(a: PhotoCrop | undefined, b: PhotoCrop): boolean {
  return (
    a?.zoom === b.zoom &&
    a.center.x === b.center.x &&
    a.center.y === b.center.y &&
    a.quarterTurns === b.quarterTurns &&
    a.straightenDeg === b.straightenDeg &&
    a.flipH === b.flipH &&
    a.flipV === b.flipV
  )
}

/**
 * Crop (or turn: `quarterTurns`) the front cover photo. No photo, or the same
 * crop, returns the same book.
 */
export function setCoverCrop(book: Book, crop: PhotoCrop): Book {
  const front = book.cover.front
  const next = normalCrop(crop)
  if (front.assetId === undefined || sameCrop(front.crop, next)) {
    return book
  }
  return { ...book, cover: { ...book.cover, front: { ...front, crop: next } } }
}

/** The front cover loses its photo and crop; its text stays. */
export function removeCoverPhoto(book: Book): Book {
  const front = book.cover.front
  if (front.assetId === undefined && front.crop === undefined) {
    return book
  }
  return { ...book, cover: { ...book.cover, front: { text: front.text } } }
}

/**
 * Crop (or turn) one endpaper's photo; both sides when
 * `settings.endpapers.same` (they show one photo). A side with no photo, or
 * the same crop, is left as it is.
 */
export function setEndpaperCrop(
  book: Book,
  side: 'front' | 'back',
  crop: PhotoCrop,
): Book {
  const next = normalCrop(crop)
  const sides: ('front' | 'back')[] = book.settings.endpapers.same
    ? ['front', 'back']
    : [side]
  const endpapers = { ...book.endpapers }
  let changed = false
  for (const key of sides) {
    const paper = endpapers[key]
    if (paper.assetId !== undefined && !sameCrop(paper.crop, next)) {
      endpapers[key] = { ...paper, crop: next }
      changed = true
    }
  }
  return changed ? { ...book, endpapers } : book
}

/** Drop cover and endpaper photos whose assets left the book. */
export function clearRemovedCoverAssets(
  book: Book,
  removed: ReadonlySet<string>,
): Book {
  const gone = (assetId: string | undefined): boolean =>
    assetId !== undefined && removed.has(assetId)
  const stripPanel = (panel: Cover['front']): Cover['front'] =>
    gone(panel.assetId) ? { text: panel.text } : panel
  const stripPaper = (paper: Endpapers['front']): Endpapers['front'] =>
    gone(paper.assetId) ? {} : paper
  const cover = {
    ...book.cover,
    front: stripPanel(book.cover.front),
    spine: stripPanel(book.cover.spine),
    back: stripPanel(book.cover.back),
  }
  const endpapers = {
    front: stripPaper(book.endpapers.front),
    back: stripPaper(book.endpapers.back),
  }
  const same =
    cover.front === book.cover.front &&
    cover.spine === book.cover.spine &&
    cover.back === book.cover.back &&
    endpapers.front === book.endpapers.front &&
    endpapers.back === book.endpapers.back
  return same ? book : { ...book, cover, endpapers }
}
