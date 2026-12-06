import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D23 rd-design-turn-page (Designer spec rd-design-1 5; Studio `43`, `05g`), pages 7–8 at Fit, no rulers. A still
   cannot place the system's pointer: each shows the pointer's picture where it would be, until the first pointer
   move over the table. FH12: `s1` selected, the picture 11 px out of its upper right corner. FH13: the hero held in
   a turn at 6° from that corner, `Angle 6°` on the status line, the Angle field `6°`. FH14: `s1` held in a turn at
   15° with Shift. FH15: `s1` selected, the picture at each of its four corners (a screen has one pointer). A held
   turn ends at the first press or key; Esc gives back 0°. */

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 12,
    name: "Beside a corner",
    start: { spread: 3, views: DEFAULT_VIEWS, selected: ["s1"], pointers: [{ id: "s1", corner: "ne" }] },
  },
  {
    nn: 13,
    name: "Turning, 6°",
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["hero"],
      angles: { hero: 6 },
      turning: { id: "hero", corner: "ne", from: 0 },
    },
  },
  {
    nn: 14,
    name: "Turning with Shift, 15°",
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["s1"],
      angles: { s1: 15 },
      turning: { id: "s1", corner: "ne", from: 0 },
    },
  },
  {
    nn: 15,
    name: "The cursor at each corner",
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["s1"],
      pointers: (["ne", "se", "sw", "nw"] as const).map((corner) => ({ id: "s1", corner })),
    },
  },
]
