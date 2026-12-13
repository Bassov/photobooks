import { Site } from "../../Site/Site"

/* RD15 (spec rd-shelf 5, 4.6): `Dublin, on foot` at view 4 (`7–8 / 16`) with the file of the left page's photograph
   gone: its frame keeps the photo's colour (its `dominant`; Designer Spec rd-demo-book-1 5 replaces the empty-frame
   look for a photo whose colour is known), nothing is said. */
export const name = "A photo that did not load"
export function Demo() {
  return <Site books="eight" start={{ link: "dublin-on-foot" }} read={{ view: 4 }} lost={["dublin-black-and-white/07"]} />
}
