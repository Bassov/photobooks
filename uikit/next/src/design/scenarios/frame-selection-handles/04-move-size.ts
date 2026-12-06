import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D4 rd-design-move-size (Designer spec rd-design 4.1, 4.5, 4.10, 5). FH03: the hero on page 7 being sized, its left
   edge caught by column 3: the magenta line with `column 3` under it, the frame's left line open (`05`). FH04: `s1`
   travelling 12 mm down, its left edge held on column 3 (4.10: the picture of `05` with the frame moving). Both are
   stills of a drag until the first press; then the frames move and size live. Pages 7–8 at Fit. */
export const scenarios: readonly DesignScenario[] = [
  {
    nn: 3,
    name: "Sizing, caught by a column",
    start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], caught: { id: "hero", edge: "l" } },
  },
  {
    nn: 4,
    name: "Moving a frame",
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["s1"],
      moved: { id: "s1", by: [0, 12] },
      caught: { id: "s1", edge: "l" },
    },
  },
]
