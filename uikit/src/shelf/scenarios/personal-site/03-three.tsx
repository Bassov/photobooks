import { Site } from "../../Site/Site"

/* SH03 (spec rd-shelf 5, hand-off 3): the first three of the eight; the row fits, no map. */
export const name = "3 books"
export function Demo() {
  return <Site books={3} />
}
