import { samplePhoto } from "../../../book/demo/book"
import { DEFAULT_VIEWS } from "../../demo/state"
import { type DesignFrame, SPARE_PHOTO, SPREAD_MM } from "../../demo/spreads"
import type { DesignScenario } from "../../scenarios"

/* D24 rd-design-small-handles (Designer spec rd-masters-1 5; Studio `53` row 2). A small frame selected on page 7 at
   Fit, at X 18, Y 18 mm of the spread (75.94, 256.94 of the window), added through `extra` on pages 7–8 as Arrange
   shows them (`arranged`: page 7's first two columns are free there, the hero stands from column 3). FH16: an empty frame
   5 × 5 mm (9.43 px): both sides short, four handles outside its corners. FH17: a photo 40 × 16 mm (75.43 × 30.17):
   one side short, four handles outside the middles of its sides. */

const at = (id: string, w: number, h: number): Pick<DesignFrame, "id" | "x" | "y" | "w" | "h"> => ({
  id,
  x: 18 / SPREAD_MM.w,
  y: 18 / SPREAD_MM.h,
  w: w / SPREAD_MM.w,
  h: h / SPREAD_MM.h,
})

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 16,
    name: "Small frame, four corners",
    start: {
      spread: 3,
      arranged: true,
      views: DEFAULT_VIEWS,
      selected: ["small"],
      extra: [{ ...at("small", 5, 5), kind: "empty" }],
      // D23 (addendum rd-masters-1 5): the pointer's picture 11 px out of the upper right handle
      pointers: [{ id: "small", corner: "ne" }],
    },
  },
  {
    nn: 17,
    name: "One short side",
    start: {
      spread: 3,
      arranged: true,
      views: DEFAULT_VIEWS,
      selected: ["short"],
      extra: [
        {
          ...at("short", 40, 16),
          kind: "photo",
          photo: samplePhoto(SPARE_PHOTO),
        },
      ],
    },
  },
]
