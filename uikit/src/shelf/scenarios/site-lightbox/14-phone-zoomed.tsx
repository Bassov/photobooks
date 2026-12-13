import { Site } from "../../Site/Site"

/* RD14 (spec rd-shelf 5, 4.5): `Dublin, on foot` at view 4 in a 390 × 844 box at 200 % about the middle: the same
   zoom bar at the foot; 100 % is the page as the reader first shows it. */
export const name = "Phone, zoomed"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4, zoom: { z: 2 } }} box={{ w: 390, h: 844 }} />
}
