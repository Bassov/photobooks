import { Site } from "../../Site/Site"

/* RD02 (spec rd-shelf 5, `56b`): `Dublin, on foot` at view 4 with Play on: `Pause` held white 16 %, the line under
   the spread's picture in the strip at 45 % of the wait. The clock is held there until the pointer first moves over
   the demo; then it runs on and the next spread turns. */
export const name = "Playing"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4, play: 0.45 }} />
}
