import { BOOK, bookPhotoId, type SampleBook } from "../../book/demo/book"
import { withMissing, withoutFile } from "../../book/demo/missing"
import { MASTER_OF } from "./masters"
import type { MasterState } from "./state"

/* The long sample (Designer spec rd-masters 5 MF10, hand-off 4.3 "three digits"). Designer decision (rd-demo-book 4):
   `LONG_BOOK` is the sample book itself (110 pages); the spread with a three-figure label is pages 101–102
   (pictures 83 and 84), the first such spread with two pictures, with their two files gone. Only there: the book
   opens with 2 missing. Kit only: sample data. */

/** Pages 101–102, the spread whose label reads three digits and ▲ `2 missing`. */
export const LONG_PAGES = "101–102"

/** The sample book with the two photos of `LONG_PAGES` marked missing (the files of that spread alone). */
export const LONG_BOOK: SampleBook = {
  ...BOOK,
  spreads: BOOK.spreads.map((s) =>
    s.pages === LONG_PAGES ? { ...s, photos: s.photos.map((p, k) => (p && k < 2 ? { ...p, missing: true } : p)) } : s,
  ),
}

/** The spread of `LONG_PAGES` by index (50). */
export const LONG_AT = LONG_BOOK.spreads.findIndex((s) => s.pages === LONG_PAGES)

/** The label's scenarios on pages 7–8 (MF09, TG07; R2, two edits named): `06.webp` gone from the folder and 05
 *  taken out of its frame, so the label reads `1 missing, 1 empty`. */
export const LABEL_BOOK: SampleBook = withoutFile(withMissing(BOOK, ["06"]), bookPhotoId("05"))

/** Each spread's master in the long book: the sample's own. */
export const LONG_MASTERS: MasterState = MASTER_OF
