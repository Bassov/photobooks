import { Site } from "../../Site/Site"

/* SH07 (spec rd-shelf 5, mock-up `55`): the hundred, a long row arriving: Ruby in hand with its place from x 150, the
   rest running off to the right at 19.15 px per cm; only the books in sight are made. Under the count, the map of the
   hundred, its frame over the books whole in the box. */
export const name = "100 books"
export function Demo() {
  return <Site books={100} />
}
