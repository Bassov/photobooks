import {
  BARE_PLATE_RATIO,
  bookCoverGeometry,
  designOf,
  stampOn,
  type Book,
  type CoverDesign as BookDesign,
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

/** The cover's photo as the screen has it: its picture's address once read, whether its file is gone. */
export interface CoverPicture {
  src: string | undefined
  missing: boolean
}

/** The photo's width over its height, its EXIF turn applied; a bare plate's while the asset has no size. */
function ratioOf(book: Book, assetId: string | undefined): number {
  const asset = assetId === undefined ? undefined : book.assets[assetId]
  const { widthPx: w = 0, heightPx: h = 0, orientation = 1 } = asset ?? {}
  if (w <= 0 || h <= 0) return BARE_PLATE_RATIO
  // EXIF 5–8 stand the photo on its side
  return orientation >= 5 ? h / w : w / h
}

/**
 * The book as the kit's `Cover` (Designer Spec rd-prod-w5 §5 P34a): the design by R4 (`designOf`: no saved design
 * reads `Photo all over` with a photo, `Type only` without), the cloth = `backFill` with the kit's stamp on it, the
 * front's title, the back's and the spine's texts, the title's face, the front photo with its crop. The crop's
 * centre is the photo's focus; a zoom or a quarter turn is the kit's crop around it (P34d edits it).
 */
export function coverOf(book: Book, picture: CoverPicture): Cover {
  const { front, back, spine, style } = book.cover
  const colour = style.backFill
  const { assetId, crop } = front
  const turn = crop?.quarterTurns ?? 0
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
      focus: crop === undefined ? { x: 0.5, y: 0.5 } : crop.center,
      ratio: ratioOf(book, assetId),
      onPhoto: 'white',
    },
    ...(assetId === undefined
      ? { photoState: 'none' as const }
      : picture.missing
        ? { photoState: 'missing' as const }
        : {}),
    ...(crop === undefined ? {} : kitCrop(crop, turn)),
  }
}

/** The book's crop as the kit's: its zoom in %, the move at the focus, its quarter turns; none as placed. */
function kitCrop(source: PhotoCrop, turn: number): { crop?: CoverCrop } {
  const { zoom } = source
  if (zoom <= 1 && turn === 0) return {}
  return { crop: percentCrop([zoom * 100, turn]) }
}

/** The kit's crop of a zoom in % and quarter turns, at the focus. */
function percentCrop(parts: readonly [number, number]): CoverCrop {
  const [zoom, turn] = parts
  return { zoom, x: 0, y: 0, turn }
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
