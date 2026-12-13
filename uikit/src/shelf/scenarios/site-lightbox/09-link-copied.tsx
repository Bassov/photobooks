import { Site } from "../../Site/Site"

/* RD09 (spec rd-shelf 5, `58` fig 8): `Dublin, on foot` at view 4 after Copy link: the reader's message `Link copied`
   in the bar where the title stands, held for the still. */
export const name = "Link copied"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4, message: "Link copied" }} />
}
