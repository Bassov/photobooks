import { samplePhoto } from "../../../book/demo/book"
import { ARRANGED_7_8, type DesignFrame, SPARE_PHOTO, SPREAD_MM } from "../../demo/spreads"
import { DEFAULT_VIEWS, type DesignView } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D5 rd-design-snap-more (Designer spec rd-design 4.5, 5; hand-off 4.5, `37` row 3), pages 7–8 as Arrange shows them
   (`arranged`; hand-off switch-accept C2: the guides on 06's edges, upright at 424 mm, lying at 18 mm). GR04: page
   8's lower left frame moved right, its right edge caught by the upright guide (06's left): the line runs the
   height of page 8's margin box with `guide` beside it; up onto the lying guide it would lie across the Title.
   GR05: a third photo on page 7's lower row, 5 mm left of the two there (88, 89), holds at equal gaps: a measure in
   each gap and `equal gaps, 5 mm` under the first. Its `Grid` is off: with the 5 mm gutter a 5 mm gap beside the
   grid's frames lies on a column's edge, and a column comes before equal gaps. Pages 7–8 at Fit, a still of the
   drag until the first press. */
const NO_GRID: readonly DesignView[] = ["guides", "snap"]

const s1 = ARRANGED_7_8.frames.find((f) => f.id === "s1")
const hand = ARRANGED_7_8.frames.find((f) => f.id === "hand-1")
const tall = ARRANGED_7_8.frames.find((f) => f.id === "tall")
/** The third photo (the tray's spare, 60 mm wide, in page 7's free first two columns) 5 mm left of `s1`. */
const LOOSE_W = 60
const loose: DesignFrame[] = s1
  ? [
      {
        id: "loose",
        kind: "photo",
        x: s1.x - (5 + LOOSE_W) / SPREAD_MM.w,
        y: s1.y,
        w: LOOSE_W / SPREAD_MM.w,
        h: s1.h,
        photo: samplePhoto(SPARE_PHOTO),
      },
    ]
  : []
/** GR04's move: the empty frame's right edge onto 06's left, in millimetres. */
const toGuide = hand && tall ? (tall.x - hand.x - hand.w) * SPREAD_MM.w : 0

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 4,
    name: "Snap on a guide",
    start: {
      spread: 3,
      arranged: true,
      views: DEFAULT_VIEWS,
      selected: ["hand-1"],
      moved: { id: "hand-1", by: [toGuide, 0] },
      caught: { id: "hand-1", edge: "r" },
    },
  },
  {
    nn: 5,
    name: "Equal gaps",
    start: { spread: 3, arranged: true, views: NO_GRID, selected: ["loose"], extra: loose, gaps: "loose" },
  },
]
