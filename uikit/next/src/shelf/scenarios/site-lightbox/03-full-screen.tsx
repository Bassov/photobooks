import { Site } from "../../Site/Site"

/* RD03 (spec rd-shelf 5, `58` fig 3): `Dublin, on foot` at view 4 in full screen, the bar shown with
   `Exit full screen`. A scenario cannot ask the browser without a press, so the state is shown (spec rd-shelf 4.4);
   the bar stays until the pointer first moves, then steps away after 2 s at rest. */
export const name = "Full screen"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4, full: "on" }} />
}
