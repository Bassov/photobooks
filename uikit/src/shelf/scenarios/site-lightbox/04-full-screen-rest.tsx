import { Site } from "../../Site/Site"

/* RD04 (spec rd-shelf 5, `56c`): `Dublin, on foot` at view 4 in full screen at rest: the bar and the strip gone, the
   spread in its place and size. A pointer move brings them back. */
export const name = "Full screen, at rest"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4, full: "rest" }} />
}
