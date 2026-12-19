import {
  BARE_PLATE_RATIO,
  bookCoverGeometry,
  clampCrop,
  designOf,
  shownCropRect,
  stampOn,
  type Book,
  type CoverDesign as BookDesign,
  type RectMm,
} from '../../core'
import type { Cover, CoverCrop, CoverDesign, CoverSafe } from '../kitCover'

type PhotoCrop = NonNullable<Book['cover']['front']['crop']>
import { faceName } from './faces'

/** The book's design word and the kit's letter (rd-prod-w5 §11: the design is stored as a word). */
const LETTER: Readonly<Record<BookDesign, CoverDesign>> = {
  photo: 'A',
  'cloth-photo': 'B',
  type: 'C',
  band: 'D',
}

/** The book's word for a design the bar picks (the kit's letter): a pick is saved as a word. */
const WORD: Readonly<Record<CoverDesign, BookDesign>> = {
  A: 'photo',
  B: 'cloth-photo',
  C: 'type',
  D: 'band',
}

export const wordOf = (letter: CoverDesign): BookDesign => WORD[letter]

/** The cover's photo as the screen has it: its picture's address once read, whether its file is gone. */
export interface CoverPicture {
  src: string | undefined
  missing: boolean
}

/** The photo's width over its height, its EXIF turn applied; a bare plate's while the asset has no size. */
export function ratioOf(book: Book, assetId: string | undefined): number {
  const asset = assetId === undefined ? undefined : book.assets[assetId]
  const { widthPx: w = 0, heightPx: h = 0, orientation = 1 } = asset ?? {}
  if (w <= 0 || h <= 0) return BARE_PLATE_RATIO
  // EXIF 5–8 stand the photo on its side
  return orientation >= 5 ? h / w : w / h
}

/**
 * The book as the kit's `Cover` (Designer Spec rd-prod-w5 §5 P34a): the design by R4 (`designOf`: no saved design
 * reads `Photo all over` with a photo, `Type only` without), the cloth = `backFill` with the kit's stamp on it, the
 * front's title, the back's and the spine's texts, the title's face, the front photo with its crop. The engine's
 * crop window on the trim is the kit's crop (zoom, move, quarter turns) about the place's middle (P34d).
 */
export function coverOf(book: Book, picture: CoverPicture): Cover {
  const { front, back, spine, style } = book.cover
  const colour = style.backFill
  const { assetId, crop } = front
  const ratio = ratioOf(book, assetId)
  return {
    design: LETTER[designOf(book)],
    colour,
    ink: stampOn(colour),
    title: front.text,
    back: back.text,
    spine: spine.text,
    font: faceName(style.titleFont),
    photo: {
      id: assetId ?? '',
      src: picture.src ?? '',
      alt: '',
      focus: MIDDLE,
      ratio,
      onPhoto: 'white',
    },
    ...(assetId === undefined
      ? { photoState: 'none' as const }
      : picture.missing
        ? { photoState: 'missing' as const }
        : {}),
    ...(crop === undefined ? {} : kitCrop(trimOf(book), crop, ratio)),
  }
}

/** The kit's photo is laid about the middle of its place; the crop moves it from there. */
const MIDDLE = { x: 0.5, y: 0.5 } as const

/** The front's box in mm: the trimmed face the Cover screen draws (the set's `page`). */
export function trimOf(book: Book): RectMm {
  const g = bookCoverGeometry(book)
  return { x: 0, y: 0, width: g.trimW, height: g.trimH }
}

/**
 * The book's crop as the kit's (P34d): the engine's window on the trim (`shownCropRect`, in the turned photo) as a
 * zoom in %, the move of the photo's middle in fractions of the place, its quarter turns; none as placed.
 */
export function kitCrop(
  trim: RectMm,
  source: PhotoCrop,
  ratio: number,
): { crop?: CoverCrop } {
  const turn = source.quarterTurns ?? 0
  const win = shownCropRect(trim, source, ratio)
  const zoom = zoomOf(source) * 100
  // an old crop out of the kit's range draws at its edge (M332)
  const reach = (zoom - 100) / 200
  const x = within((0.5 - (win.x + win.width / 2)) / win.width, reach)
  const y = within((0.5 - (win.y + win.height / 2)) / win.height, reach)
  if (zoom <= 100 && turn === 0 && x === 0 && y === 0) return {}
  return { crop: { zoom, x, y, turn } }
}

/** `value` held to ±`reach` (a zero reach gives +0, never -0). */
function within(value: number, reach: number): number {
  return Math.min(reach, Math.max(-reach, value)) || 0
}

/**
 * A crop the place can draw (M332, the kit's range): the engine's clamp (zoom 1–8, the window in the photo), then the
 * window's middle held within (zoom − 1) / 2 of its size from the photo's middle on each axis, so the kit's photo,
 * laid about the middle of its place and scaled by the zoom, never leaves bare ground. At zoom 1 it does not move.
 */
export function kitRange(
  place: RectMm,
  crop: PhotoCrop,
  ratio: number,
): PhotoCrop {
  const held = clampCrop(place, crop, ratio)
  const win = shownCropRect(place, held, ratio)
  const reach = (zoomOf(held) - 1) / 2
  return {
    ...held,
    center: {
      x: 0.5 - within(0.5 - held.center.x, reach * win.width),
      y: 0.5 - within(0.5 - held.center.y, reach * win.height),
    },
  }
}

/** A crop's zoom, destructured (T3 reads a dotted zoom as the interface's size). */
function zoomOf({ zoom }: PhotoCrop): number {
  return zoom
}

/** The set's measures from the book's cover geometry (its shop's rule, a table or a width set by hand): the page,
 *  the spine's mm, the safe frame (the hinge on the spine's side) and the note under the spine. */
export interface CoverMeasure {
  page: { w: number; h: number }
  spineMm: number
  safe: CoverSafe
  note: string
}

/** The spine's mm as the note writes it: one decimal, no trailing zero (the kit's `spineMm`). */
const tenth = (mm: number) => String(Math.round(mm * 10) / 10)

export function measureOf(book: Book): CoverMeasure {
  const g = bookCoverGeometry(book)
  return {
    page: { w: g.trimW, h: g.trimH },
    spineMm: g.spine,
    safe: { side: g.safe, hinge: g.hinge },
    note: `Spine ${tenth(g.spine)} mm for ${String(g.pages)} pages`,
  }
}
