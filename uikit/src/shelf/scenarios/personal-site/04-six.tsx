import { Site } from "../../Site/Site"

/* SH04 (spec rd-shelf 5, hand-off 3): the first six of the eight; the row fits, no map. */
export const name = "6 books"
export function Demo() {
  return <Site books={6} />
}
