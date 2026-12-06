import { Site } from "../../Site/Site"

/* RD10 (spec rd-shelf 5, 4.4): `Dublin, on foot` at view 4 in a browser without full screen
   (`document.fullscreenEnabled` false): three commands, Play, All pages and Copy link, right edge 1424. */
export const name = "No full screen"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4, fullscreen: false }} />
}
