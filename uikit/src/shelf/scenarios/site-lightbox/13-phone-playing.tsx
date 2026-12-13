import { Site } from "../../Site/Site"

/* RD13 (spec rd-shelf 5, 4.4): `Dublin, on foot` at view 4 in a 390 × 844 box with Play on: the pause icon at the
   counter held white 16 %, the line under the page's picture in the strip at 45 % of the wait, held until the
   pointer first moves. */
export const name = "Phone, playing"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4, play: 0.45 }} box={{ w: 390, h: 844 }} />
}
