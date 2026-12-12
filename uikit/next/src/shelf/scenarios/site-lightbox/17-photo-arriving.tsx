import { Site } from "../../Site/Site"

/* Designer Spec rd-demo-book-1 5, 7 (hand-off 4.7, `79`): the sample book as published (its pages 7–8 as Design left
   them: 05 and 06, as `A spread made in Design`) open in the reader at view 4
   with 06's picture on its way, and the strip's pictures past pages 9–10: each place holds its photo's colour (`tone`)
   until the picture arrives; the reader turns at once, nothing is said. */
export const name = "A photo arriving"
export function Demo() {
  return <Site books="designed" start={{ link: "thailand-summer-2026" }} read={{ view: 4 }} late={["thailand/06"]} lateAfter={5} />
}
