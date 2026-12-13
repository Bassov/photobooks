import { Site } from "../../Site/Site"

/* SH05 (spec rd-shelf 5, hand-off 3, 4.2): the first twelve of the hundred; at 1440 × 900 they still fit (the row is
   long from 20), so every book is made smaller and there is no map. */
export const name = "12 books"
export function Demo() {
  return <Site books={12} />
}
