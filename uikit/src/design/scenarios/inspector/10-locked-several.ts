import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D13 rd-design-inspector-several (Designer spec rd-design 3 rows AlignSection, DistributeSection, OrderSection, 4.7,
   5; hand-off 4.1, 4.3, `05d`, `08c`, `38`), pages 7–8 at Fit. IN10 Locked: 06 (`s1`) locked and selected, its lock on
   the page; the panel's X, Y, W, H and Angle off, header `Page 8, locked`, Lock on. IN11 Several, one locked (pages 7–8 as
   Arrange shows them, `arranged`): the two small photos of page 7 (88 `s1`, 89 `s2`) and the empty frame of page 8 selected, the empty one locked: `3 frames`, `2 photos,
   1 empty`; Align, Distribute, Order with `layers 3–5 of 6`, and `1 of 3 locked` beside the switch, off. */

export const scenarios: readonly DesignScenario[] = [
  { nn: 10, name: "Locked", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["s1"], locked: ["s1"] } },
  {
    nn: 11,
    name: "Several, one locked",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["s1", "s2", "hand-1"], locked: ["hand-1"] },
  },
]
