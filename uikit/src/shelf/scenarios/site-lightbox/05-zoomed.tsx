import { Site } from "../../Site/Site"

/* RD05 (spec rd-shelf 5, `56d`): `Dublin, on foot` at view 4 at 200 %, the spread's point (0.31, 0.52) in the
   middle of the box: the bar and the strip have stepped away, one bar at the foot says `200 %` and has `Fit`. */
export const name = "Zoomed 2×"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4, zoom: { z: 2, at: [0.31, 0.52] } }} />
}
