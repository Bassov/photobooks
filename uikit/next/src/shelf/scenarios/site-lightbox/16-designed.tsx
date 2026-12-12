import { Site } from "../../Site/Site"

/* RD16 (Designer spec rd-demo-1 4.6, 5; accepted `57b`; R2 of Designer Spec rd-demo-book 4): the published hero, its
   reader open at view 4, pages 7–8 after a visit to Design (one edit: `MADE_SAMPLE`); the strip's picture and
   `All pages` (live, from the bar) draw the same paper. */
export const name = "A spread made in Design"

export function Demo() {
  return <Site books="designed" start={{ link: "thailand-summer-2026" }} read={{ view: 4 }} />
}
