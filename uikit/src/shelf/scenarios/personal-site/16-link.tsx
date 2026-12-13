import { Site } from "../../Site/Site"

/* SH16 (spec rd-shelf 5): a link to a book of the eight (`start.link`): the shelf opens with that book in hand. */
export const name = "Link to a book"
export function Demo() {
  return <Site books="eight" start={{ link: "japan-in-the-rain" }} />
}
