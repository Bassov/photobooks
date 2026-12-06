import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"

/* The Finish sheet's words (Studio `screens/_finish.js` WORDS, `13-finish.js`; hand-off rd-finish 4.6, 4.7).
   N1 holds what the three cards say at rest; the runs', results' and failures' words come with N5 and N6. */

export const TITLE = SAMPLE_BOOK.title
/** The address of screen 13. */
export const SITE = "photos.example.com"

/** The book's three facts under its cover (screen 13). */
export const FACTS = [SAMPLE_BOOK.size, `${String(SAMPLE_BOOK.pages)} pages`, "Generic print shop"] as const

export const WORDS = {
  sheet: { title: "Finish", close: "Close" },
  pdf: { title: "Print-ready PDF", go: "Save PDF" },
  publish: { title: "Publish online", go: "Publish", line: `“${TITLE}” goes to ${SITE}` },
  site: { title: "Save website to a folder", pick: "Choose folder…", line: "Nothing is uploaded." },
} as const

/** A row of the check list: `fine` (the tick), `look` (the triangle: to look at). N2 brings the other kinds. */
export type CheckKind = "fine" | "look"
export interface CheckRowData {
  kind: CheckKind
  text: string
  /** The row has `Show` (N2 wires where it goes). */
  show?: boolean
}

/** The rows of screen 13. */
export const ROWS_13: readonly CheckRowData[] = [
  { kind: "fine", text: "26 pages, within Generic's 20–120" },
  { kind: "look", text: "3 photos under 150 ppi", show: true },
  { kind: "look", text: "1 empty frame on page 8", show: true },
  { kind: "look", text: "Text overflows on page 8", show: true },
]

/** The Options row closed: the accepted setting's summary (`summary()` of `_finish.js`). */
export const OPTIONS = { title: "Options", summary: "Pages and cover, crop marks, no booklet" } as const
