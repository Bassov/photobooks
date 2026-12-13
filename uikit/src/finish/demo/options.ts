import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { CHECKING, type CheckList } from "./check"

/* The PDF card's Options (Designer spec rd-finish 4.3; hand-off 4.3; Studio `screens/_finish.js` `summary`,
   `makes`, `options`). The setting is the book's and is kept (in the kit: for the scenario's life). */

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

/** Sheets of a booklet: four pages on a sheet with 2 a side, eight with 4 a side (110 pages: 28, 14). */
const SHEETS: Record<Exclude<Booklet, "None">, number> = {
  "2 pages a side": Math.ceil(SAMPLE_BOOK.pages / 4),
  "4 pages a side": Math.ceil(SAMPLE_BOOK.pages / 8),
}
/** A booklet's sheets (28 with 2 pages a side, 14 with 4). */
export const sheetsOf = (booklet: Exclude<Booklet, "None">): number => SHEETS[booklet]

/** The cover file: two 28 × 21 cm boards, the 30 mm spine of 110 pages, 1.5 cm of wrap on every side. */
const COVER = "62 × 24 cm"

export const OPTIONS_WORDS = {
  title: "Options",
  booklet: "Booklet",
  bleed: "Bleed and crop marks",
  bleedOn: "3 mm, from Generic",
  bleedOff: "Trim size, no marks",
} as const

/** The closed row's summary, at the right. */
export const summary = ({ booklet, bleed }: PdfOptionsValue): string => {
  const marks = bleed ? "crop marks" : "no marks"
  return booklet === "None" ? `Pages and cover, ${marks}, no booklet` : `Booklet of ${booklet}, ${marks}, no cover`
}

/** The line under the open rows: what will be made. */
export const makes = ({ booklet, bleed }: PdfOptionsValue): string =>
  booklet === "None"
    ? `${String(SAMPLE_BOOK.pages)} pages in one file${bleed ? "" : ", at the trim size"}. The cover in another, ${COVER} with its spine.`
    : `For a printer that prints both sides: ${String(SAMPLE_BOOK.pages)} pages on ${String(SHEETS[booklet])} sheets, to ${booklet === "2 pages a side" ? "fold and staple" : "cut, fold and staple"}. No cover file.`

/** A booklet has no cover file: the cover's rows leave the check list at once. */
export const checkFor = (list: CheckList, { booklet }: PdfOptionsValue): CheckList =>
  list === CHECKING || booklet === "None" ? list : list.filter((r) => r.cover !== true)
