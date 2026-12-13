import { Site } from "../../Site/Site"

/* RD08 (spec rd-shelf 5, 4.1): the end card of the only book on the shelf, Ruby: `Close the book` only, no next. */
export const name = "End card, the only book"
export function Demo() {
  return <Site books="one" start={{ link: "ruby" }} read={{ view: "end" }} />
}
