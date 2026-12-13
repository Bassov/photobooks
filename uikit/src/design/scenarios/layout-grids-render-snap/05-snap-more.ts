import { samplePhoto } from "../../../book/demo/book"
import { MORE_7_8, MORE_PHOTOS } from "../../demo/more78"
import { type DesignFrame, SPREAD_MM } from "../../demo/spreads"
import { DEFAULT_VIEWS, type DesignView } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D5 rd-design-snap-more (Designer spec rd-design 4.5, 5; hand-off 4.5, `37` row 3). GR04: page 8's lower left
   frame moved up, its top caught by the lying guide (06's top, 18.9 mm): the lying line runs from the spine to its
   right end, `guide` 8 px left of it. GR05: a third photo on page 7's lower row, 5 mm left of the two there,
   holds at equal gaps: a measure in each gap and `equal gaps, 5 mm` under the first. Its `Grid` is off: with the
   5 mm gutter a 5 mm gap beside the grid's frames lies on a column's edge, and a column comes before equal gaps.
   Pages 7–8 at Fit, a still of the drag until the first press. */
const NO_GRID: readonly DesignView[] = ["guides", "snap"]

const s2 = MORE_7_8.find((f) => f.id === "s2")
/** The row of page 7 (rule R2: pages 7–8 have one picture there, 05 under the row): an empty frame two columns
 *  wide and the third photo (the tray's spare, 89, 60 mm wide so its middle stays clear of the page's middle) between
 *  it and `s2`, 5 mm from each. */
const LOOSE_W = 60
const loose: DesignFrame[] = s2
  ? [
      {
        id: "row",
        kind: "empty",
        x: s2.x - (5 + LOOSE_W + 5 + 77) / SPREAD_MM.w,
        y: s2.y,
        w: 77 / SPREAD_MM.w,
        h: s2.h,
      },
      {
        id: "loose",
        kind: "photo",
        x: s2.x - (5 + LOOSE_W) / SPREAD_MM.w,
        y: s2.y,
        w: LOOSE_W / SPREAD_MM.w,
        h: s2.h,
        photo: samplePhoto(MORE_PHOTOS.spare),
      },
    ]
  : []

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 4,
    name: "Snap on a guide",
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["hand-1"],
      // rule R2: up onto the lying guide on 06's top, 18.9 mm (Designer Spec rd-demo-book 4)
      moved: { id: "hand-1", by: [0, 18.9 - 107.5] },
      caught: { id: "hand-1", edge: "t" },
    },
  },
  {
    nn: 5,
    name: "Equal gaps",
    start: { spread: 3, views: NO_GRID, selected: ["loose"], extra: loose, gaps: "loose" },
  },
]
