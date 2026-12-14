import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { makes as makesOf, OPTIONS_WORDS, type Booklet, type PdfOptionsValue } from "../options"

/* The PDF card's Options in the kit (Designer spec rd-finish 4.3): the sample book's numbers that
   `finish/options.ts` takes by argument. The setting is kept for the scenario's life. */

export { checkFor, OPTIONS_AT_REST, type Booklet, type PdfOptionsValue } from "../options"

/** Sheets of a booklet: four pages on a sheet with 2 a side, eight with 4 a side (110 pages: 28, 14). */
const SHEETS: Record<Exclude<Booklet, "None">, number> = {
  "2 pages a side": Math.ceil(SAMPLE_BOOK.pages / 4),
  "4 pages a side": Math.ceil(SAMPLE_BOOK.pages / 8),
}
/** A booklet's sheets (28 with 2 pages a side, 14 with 4). */
export const sheetsOf = (booklet: Exclude<Booklet, "None">): number => SHEETS[booklet]

/** The cover file: two 28 × 21 cm boards, the 30 mm spine of 110 pages, 1.5 cm of wrap on every side. */
const COVER = "62 × 24 cm"

/** The shop's bleed beside the switch: Generic's 3 mm. */
export const BLEED_NOTE = OPTIONS_WORDS.bleedOn(3, "Generic")

/** The line under the open rows for the sample book. */
export const makes = (value: PdfOptionsValue): string =>
  makesOf(value, {
    pages: SAMPLE_BOOK.pages,
    sheets: value.booklet === "None" ? 0 : SHEETS[value.booklet],
    cover: COVER,
  })
