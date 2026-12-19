import {
  bookCoverGeometry,
  tintOf,
  wordsOn,
  type Book,
  type Endpaper,
  type RectMm,
  type Words,
} from '../../core'
import type { CoverCrop } from '../kitCover'
import { kitCrop, ratioOf } from './coverModel'

/** The side of an Endpaper screen (`state/view.ts`'s `endpaper`). */
export type EndpaperSide = 'front' | 'back'

/** The engine's crop of an endpaper's photo. */
export type PaperCrop = NonNullable<Endpaper['crop']>

/** A plain sheet's words (the kit's `ENDPAPER_WORDS`). */
export const ENDPAPER_WORDS = 'Drop a photo here, or leave the endpaper plain'

/** The notes under the halves, at 25 % and 75 % of the sheet (the kit's `EndpaperSheet`). */
export function notesOf(side: EndpaperSide): readonly [string, string] {
  return side === 'front'
    ? ['Glued inside the front cover', 'The first leaf of the book']
    : ['The last leaf of the book', 'Glued inside the back cover']
}

/** The bar under the sheet (48) and its margins: the sheet is centred in what is left above it (the kit's). */
const BAR_ZONE = 76

/** Where the sheet stands on the table, in px. */
export interface SheetPlace {
  left: number
  top: number
  width: number
  height: number
}

/** A page's size in mm. */
export interface PageMm {
  w: number
  h: number
}

/**
 * Where the sheet stands on a table `tableW` × `tableH` (the kit's `sheetPlace`): a spread of `page` as large as
 * fits 56 px narrower than the table and 40 px lower than it less the bar's zone, centred on whole pixels.
 */
export function sheetPlace(
  tableW: number,
  tableH: number,
  page: PageMm,
): SheetPlace {
  const aspect = (2 * page.w) / page.h
  const h = tableH - BAR_ZONE
  const width = Math.max(
    0,
    Math.floor(Math.min(tableW - 56, (h - 40) * aspect)),
  )
  const height = width / aspect
  return {
    left: Math.round((tableW - width) / 2),
    top: Math.round((h - height) / 2),
    width,
    height,
  }
}

/** The book's trimmed page in mm (the cover's geometry, as the Cover screen's set). */
export function pageOf(book: Book): PageMm {
  const g = bookCoverGeometry(book)
  return { w: g.trimW, h: g.trimH }
}

/** The whole sheet in mm: two pages side by side, the box an endpaper's photo is laid across (§11). */
export function sheetRect(book: Book): RectMm {
  const page = pageOf(book)
  return { x: 0, y: 0, width: 2 * page.w, height: page.h }
}

/** The paper a side shows: the back shows the front's while `same` is on, and keeps its own (spec §7 P36a). */
export function shownPaper(book: Book, side: EndpaperSide): Endpaper {
  // the front shows its own either way
  return book.endpapers[book.settings.endpapers.same ? 'front' : side]
}

/** A photo as laid: whole, about the sheet's middle (the kit's `NO_CROP`). */
export function asLaid(): CoverCrop {
  const zoom = 100
  return { zoom, x: 0, y: 0, turn: 0 }
}

/** An endpaper as its screen draws it. */
export interface Sheet {
  side: EndpaperSide
  /** The cover's colour: the sheet is its tint. */
  colour: string
  /** The kit's `tintOf` of the colour (72 % over white). */
  tint: string
  /** A plain sheet's words: their tone and strength on the tint (`wordsOn`). */
  words: Words
  same: boolean
  /** The photo laid across the sheet, or none. */
  assetId: string | undefined
  /** The photo's width over its height (EXIF turn applied). */
  ratio: number
  /** The stored crop as the kit's, read against the whole sheet; none as laid. */
  crop: CoverCrop | undefined
  /** The sheet's name for the keyboard and the reader (the kit's). */
  name: string
}

/** The book's endpaper of `side` as its screen draws it (spec §7 P36a; §11: one photo across the sheet). */
export function sheetOf(book: Book, side: EndpaperSide): Sheet {
  const colour = book.cover.style.backFill
  const tint = tintOf(colour)
  const { assetId, crop } = shownPaper(book, side)
  const ratio = ratioOf(book, assetId)
  const shown =
    // a paper's crop comes with its photo (`setEndpaperPhoto`)
    crop === undefined ? {} : kitCrop(sheetRect(book), crop, ratio)
  return {
    side,
    colour,
    tint,
    words: wordsOn(tint),
    same: book.settings.endpapers.same,
    assetId,
    ratio,
    crop: shown.crop,
    name: `${side === 'front' ? 'Front' : 'Back'} endpaper, ${assetId === undefined ? 'plain' : 'photo'}`,
  }
}
