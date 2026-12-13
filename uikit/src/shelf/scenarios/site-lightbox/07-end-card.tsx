import { Site } from "../../Site/Site"

/* RD07 (spec rd-shelf 5, the demo's `review/shelf/16-end-of-book.png`): `Dublin, on foot` at its last view: the end
   card printed on the endpaper, `Close the book` and the next book on the shelf. */
export const name = "End card"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: "end" }} />
}
