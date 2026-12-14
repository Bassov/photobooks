import { CHECKING, type CheckList } from "./check"

/* The PDF card's Options (Designer spec rd-finish 4.3; hand-off 4.3; Studio `screens/_finish.js` `summary`,
   `makes`, `options`). The setting is the book's and is kept. No sample here: the book's numbers come in by
   argument (`demo/options.ts` gives the sample's). */

export const BOOKLETS = ["None", "2 pages a side", "4 pages a side"] as const
export type Booklet = (typeof BOOKLETS)[number]

export interface PdfOptionsValue {
  /** Whether the Options row is open. */
  open: boolean
  booklet: Booklet
  /** Bleed and crop marks (one switch for both, as the old tick box was). */
  bleed: boolean
}

/** The accepted setting (screen 13): closed, no booklet, bleed on. */
export const OPTIONS_AT_REST: PdfOptionsValue = { open: false, booklet: "None", bleed: true }

export const OPTIONS_WORDS = {
  title: "Options",
  booklet: "Booklet",
  bleed: "Bleed and crop marks",
  /** The shop's bleed beside the switch when it is on: `<mm> mm, from <shop>`. */
  bleedOn: (mm: number, shop: string): string => `${String(mm)} mm, from ${shop}`,
  bleedOff: "Trim size, no marks",
} as const

/** The closed row's summary, at the right. */
export const summary = ({ booklet, bleed }: PdfOptionsValue): string => {
  const marks = bleed ? "crop marks" : "no marks"
  return booklet === "None" ? `Pages and cover, ${marks}, no booklet` : `Booklet of ${booklet}, ${marks}, no cover`
}

/** What the line under the open rows names: the book's pages, the booklet's sheets (for the setting's booklet), the
 *  cover file's size (`<w> × <h> cm`). */
export interface MakesOf {
  pages: number
  sheets: number
  cover: string
}

/** The line under the open rows: what will be made. */
export const makes = ({ booklet, bleed }: PdfOptionsValue, { pages, sheets, cover }: MakesOf): string =>
  booklet === "None"
    ? `${String(pages)} pages in one file${bleed ? "" : ", at the trim size"}. The cover in another, ${cover} with its spine.`
    : `For a printer that prints both sides: ${String(pages)} pages on ${String(sheets)} sheets, to ${booklet === "2 pages a side" ? "fold and staple" : "cut, fold and staple"}. No cover file.`

/** A booklet has no cover file: the cover's rows leave the check list at once. */
export const checkFor = (list: CheckList, { booklet }: PdfOptionsValue): CheckList =>
  list === CHECKING || booklet === "None" ? list : list.filter((r) => r.cover !== true)
