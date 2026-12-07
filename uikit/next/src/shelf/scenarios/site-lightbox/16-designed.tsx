import { Site } from "../../Site/Site"

/* RD16 (Designer spec rd-demo-1 4.6, 5; accepted `57b`): the published hero, its reader open at view 4, pages 7–8 as
   Design left them; the strip's picture and `All pages` (live, from the bar) draw the same paper. */
export const name = "A spread made in Design"

export function Demo() {
  return <Site books="hero" start={{ link: "salt-water" }} read={{ view: 4 }} />
}
