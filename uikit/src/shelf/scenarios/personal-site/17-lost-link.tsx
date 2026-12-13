import { Site } from "../../Site/Site"

/* SH17 (spec rd-shelf 5, 4.6, `58` fig 8): a link to a book that is not on the shelf (any more): the shelf of eight
   opens with the newest in hand and says `That book is not on this shelf any more`, held for the still. */
export const name = "Book not on the shelf"
export function Demo() {
  return <Site books="eight" start={{ link: "lisbon-in-winter", held: true }} />
}
