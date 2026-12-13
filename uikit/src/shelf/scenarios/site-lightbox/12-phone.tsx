import { Site } from "../../Site/Site"

/* RD12 (spec rd-shelf 5, `56e`, the demo's `review/shelf/41-phone-reader-page.png`): `Dublin, on foot` at view 4 in a
   390 × 844 box: one page at a time (`7 / 16`), the bar's two icon commands, the strip and under it Play beside the
   counter (no Full screen in the one-page form). */
export const name = "Phone"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4 }} box={{ w: 390, h: 844 }} />
}
