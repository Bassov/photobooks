import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D9 rd-design-inspector-frame. IN01 `Frame` (Designer spec rd-design 5, hand-off `05`): 06 on page 8 (`s1`,
   Designer Spec rd-demo-book 4 "Inspector photo": `06.webp`, 2880 × 3840 px, ppi by `ppiOf`) selected on pages
   7–8 at Fit, the inspector's Photo panel beside the table: Photo, Frame, Caption. Without rulers until D2 brings
   them (as GR01). */
export const scenarios: readonly DesignScenario[] = [
  { nn: 1, name: "Frame", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["s1"] } },
]
