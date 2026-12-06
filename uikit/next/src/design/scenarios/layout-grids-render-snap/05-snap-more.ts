import { type DesignFrame, SPREAD_MM, spreadAt } from "../../demo/spreads"
import { DEFAULT_VIEWS, type DesignView } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D5 rd-design-snap-more (Designer spec rd-design 4.5, 5; hand-off 4.5, `37` row 3). GR04: page 8's lower left
   photo moved 5 mm up, its top caught by the lying guide (the hero's bottom): the lying line runs from the spine to
   its right end, `guide` 8 px left of it. GR05: a third photo on page 7's lower row, 5 mm left of the two there,
   holds at equal gaps: a measure in each gap and `equal gaps, 5 mm` under the first. Its `Grid` is off: with the
   5 mm gutter a 5 mm gap beside the grid's frames lies on a column's edge, and a column comes before equal gaps.
   Pages 7–8 at Fit, a still of the drag until the first press. */
const NO_GRID: readonly DesignView[] = ["guides", "snap"]

const s1 = spreadAt(3).frames.find((f) => f.id === "s1")
/** The third photo, two columns wide, 5 mm left of `s1`. */
const loose: DesignFrame[] = s1
  ? [
      {
        id: "loose",
        kind: "photo",
        x: s1.x - (5 + 77) / SPREAD_MM.w,
        y: s1.y,
        w: 77 / SPREAD_MM.w,
        h: s1.h,
        photo: {
          id: "salt-water/21",
          src: "./tiles/salt-water-21.webp",
          alt: "A wave breaking",
          focus: { x: 0.5, y: 0.5 },
        },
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
      moved: { id: "hand-1", by: [0, -5] },
      caught: { id: "hand-1", edge: "t" },
    },
  },
  {
    nn: 5,
    name: "Equal gaps",
    start: { spread: 3, views: NO_GRID, selected: ["loose"], extra: loose, gaps: "loose" },
  },
]
