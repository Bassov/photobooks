import { DEFAULT_VIEWS } from "../../demo/state"
import { SPREAD_MM } from "../../demo/spreads"
import type { DesignScenario } from "../../scenarios"

/* D3 rd-design-select (Designer spec rd-design 5, addendum rd-design-1 4.1 and 6). FH01: the hero on page 7
   selected, its 2 px line and eight handles (`05c` without the menu). FH02: `s1` under the pointer, its 1 px line,
   nothing selected (`37` 1.1). nn 16: the smallest frame, 5 × 5 mm (9.43 px at Fit), selected in page 8's bottom
   margin where nothing else stands, for the addendum's D3 check: its eight hits do not overlap and its middle
   still takes the press. All on pages 7–8 at Fit. */
export const scenarios: readonly DesignScenario[] = [
  { nn: 1, name: "Frame selected", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"] } },
  { nn: 2, name: "Under the pointer", start: { spread: 3, views: DEFAULT_VIEWS, hover: "s1" } },
  {
    nn: 16,
    name: "The smallest frame, 5 × 5 mm",
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["small"],
      extra: [
        {
          id: "small",
          kind: "photo",
          x: 500 / SPREAD_MM.w,
          y: 196 / SPREAD_MM.h,
          w: 5 / SPREAD_MM.w,
          h: 5 / SPREAD_MM.h,
          photo: { id: "salt-water/05", src: "./tiles/salt-water-05.webp", alt: "A turtle over the sand", focus: { x: 0.5, y: 0.5 } },
        },
      ],
    },
  },
]
