import { DEFAULT_VIEWS } from "../../demo/state"
import { type DesignFrame, SPREAD_MM } from "../../demo/spreads"
import type { DesignScenario } from "../../scenarios"

/* D8 rd-design-several (Designer spec rd-masters-1 4.4, 5 FH20; Studio `53` 2.5), pages 7–8 at Fit. Two empty frames
   12 × 12 mm at X 18 and X 35, Y 18 mm of the spread, both picked: each its 2 px line; the group's 1 px box
   54.69 × 22.63 at 75.94, 256.94 of the window, one short side, so four handles outside the middles of its sides.
   On pages 7–8 as Arrange shows them (`arranged`), where page 7's first two columns are free. */

const square = (id: string, xMm: number): DesignFrame => ({
  id,
  kind: "empty",
  x: xMm / SPREAD_MM.w,
  y: 18 / SPREAD_MM.h,
  w: 12 / SPREAD_MM.w,
  h: 12 / SPREAD_MM.h,
})

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 20,
    name: "Small group",
    start: {
      spread: 3,
      arranged: true,
      views: DEFAULT_VIEWS,
      selected: ["small-a", "small-b"],
      extra: [square("small-a", 18), square("small-b", 35)],
    },
  },
]
