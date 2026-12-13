import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D4 rd-design-move-size (Designer spec rd-design 4.1, 4.5, 4.10, 5). FH03: a frame on page 7 being sized, its left
   edge caught by a column: the magenta line with the column under it, the frame's left line open (`05`); on the
   Thailand book (rule R2, more than two frames) it is `s2` (89) on column 5 of pages 7–8 as Arrange shows them
   (`arranged`). FH04:
   `s1` travelling 12 mm down, its left edge held on the upright guide (4.10: the picture of `05` with the frame
   moving). Both are stills of a drag until the first press; then the frames move and size live. Pages 7–8 at Fit. */
export const scenarios: readonly DesignScenario[] = [
  {
    nn: 3,
    name: "Sizing, caught by a column",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["s2"], caught: { id: "s2", edge: "l" } },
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
