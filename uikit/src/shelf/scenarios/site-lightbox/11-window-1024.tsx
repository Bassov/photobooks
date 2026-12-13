import { Site } from "../../Site/Site"

/* RD11 (spec rd-shelf 5, 4.4): `Dublin, on foot` at view 4 in a 1024 × 768 box. Under 1180 px the four commands take
   the narrow form, icon only (40 × 38, the word in `title` and `aria-label`), so the title keeps the bar's middle. */
export const name = "Window 1024"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4 }} box={{ w: 1024, h: 768 }} />
}
