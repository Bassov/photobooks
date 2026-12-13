import { Site } from "../../Site/Site"

/* SH01 (spec rd-shelf 5, `review/shelf/02-settled-1440.png`): the accepted demo, eight books, the newest in hand. */
export const name = "8 books"
export function Demo() {
  return <Site books="eight" />
}
