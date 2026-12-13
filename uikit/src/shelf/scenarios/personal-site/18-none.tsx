import { Site } from "../../Site/Site"

/* SH18 (spec rd-shelf 5, 4.6, `58` fig 8): a shelf with no books: the header without a count, the footer and the line
   `No books on this shelf yet.` where the no-script line stands; no row, label or map. */
export const name = "No books"
export function Demo() {
  return <Site books={0} />
}
