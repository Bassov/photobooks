import { DEFAULT_VIEWS } from "../../demo/state"
import { gridOf, spreadAt } from "../../demo/spreads"
import type { DesignScenario } from "../../scenarios"

/* D7 rd-design-draw-copy (Designer spec rd-design 4.1, 4.2, 5; hand-off rd-design 4.1, 4.2). FH07 (`37` 1.5): the
   frame `s1` stays and its copy is carried 62 px left and 16 px down of it at Fit, in the 2 px line without handles.
   FH08 (`05f`): the Frame tool drawing over the first two columns of page 7, from the margin's top down 0.6 of the
   second row (free on pages 7–8 as Arrange shows them, `arranged`); its right edge caught by `column 2`; `New frame 77 × 68.6 mm` on the status line. Pixels at Fit are
   1056 px for the 560 mm spread across, 396 px for its 210 mm down. */

const g = gridOf(spreadAt(3).grid)

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 7,
    name: "A copy carried with Alt",
    start: { spread: 3, views: DEFAULT_VIEWS, carrying: { id: "s1", by: [(-62 * 560) / 1056, (16 * 210) / 396] } },
  },
  {
    nn: 8,
    name: "Drawing a frame",
    start: {
      spread: 3,
      arranged: true,
      views: DEFAULT_VIEWS,
      tool: "frame",
      drawing: {
        box: { x: g.colX(0, 0), y: g.rowY(0), w: g.spanW(2), h: g.rowY(1) - g.rowY(0) + 0.6 * g.spanH(1) },
        edge: "r",
      },
    },
  },
]
