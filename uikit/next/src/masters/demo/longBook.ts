import { bookOf, type SampleBook } from "../../book/demo/book"
import { MASTER_OF } from "./masters"
import type { MasterState } from "./state"

/* The 120-page sample (Designer spec rd-masters 5 MF10, hand-off 4.3 "three digits"): the sample book's spreads
   repeated (`bookOf`), each taking the master its original takes, and the two photos of pages 109–110 with their
   files gone. Only there: the book opens with 2 missing. Kit only: sample data. */

/** Pages 109–110, the spread whose label reads three digits and ▲ `2 missing`. */
export const LONG_PAGES = "109–110"

const plain = bookOf(120)

/** The long book with the two photos of `LONG_PAGES` marked missing (the files of that spread alone). */
export const LONG_BOOK: SampleBook = {
  ...plain,
  spreads: plain.spreads.map((s) =>
    s.pages === LONG_PAGES ? { ...s, photos: s.photos.map((p, k) => (p && k < 2 ? { ...p, missing: true } : p)) } : s,
  ),
}

/** The spread of `LONG_PAGES` by index (54). */
export const LONG_AT = LONG_BOOK.spreads.findIndex((s) => s.pages === LONG_PAGES)

/** Each spread's master in the long book: the sample's, repeated with its spreads. */
export const LONG_MASTERS: MasterState = LONG_BOOK.spreads.map((_, i) => MASTER_OF[i % MASTER_OF.length] ?? null)
