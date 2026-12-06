import { Site } from "../../Site/Site"

/* RD01 (spec rd-shelf 5, `56`, the demo's `review/shelf/10-open-spread.png`): `Dublin, on foot` open at view 4
   (`7–8 / 16`) with the bar's four commands: Play, All pages, Copy link, Full screen. */
export const name = "Spread"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4 }} />
}
