import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D20 rd-design-crop (Designer spec rd-design 5 `photos-in-design` PD10, 4.5; hand-off rd-design 4.5 *Crop*, `37` row
   3). Pages 7–8 at Fit: the hero in crop, its photo zoomed to 140 % and moved left and down inside the frame. A live
   still: drag, arrows and the wheel move it on; Esc ends it with the hero selected. */

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 10,
    name: "The photo moved in its frame",
    start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], crop: { id: "hero", zoom: 140, x: -0.12, y: 0.06 } },
  },
]
