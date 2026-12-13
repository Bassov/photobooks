import { Site } from "../../Site/Site"

/* RD06 (spec rd-shelf 5, the demo's `review/shelf/15-all-pages.png`): `Dublin, on foot` open at view 4 (`7–8 / 16`)
   with All pages up: every spread in one centred block, the spread read last ringed. */
export const name = "All pages"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4, grid: true }} />
}
