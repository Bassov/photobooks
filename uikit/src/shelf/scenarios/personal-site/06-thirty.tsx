import { Site } from "../../Site/Site"

/* SH06 (spec rd-shelf 5 and 4.2; not drawn, D10.10): the first thirty of the hundred. At 1440 × 900 the fit would make
   them smaller than 75 % of the size the room's height gives (the row is long from 20), so the row is long: every
   book at that size, arriving with the newest in hand, the row cut by the box's right edge; the map of the thirty
   under the count. */
export const name = "30 books"
export function Demo() {
  return <Site books={30} />
}
