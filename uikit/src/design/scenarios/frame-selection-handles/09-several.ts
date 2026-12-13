import { DEFAULT_VIEWS } from "../../demo/state"
import { ARRANGED_7_8 } from "../../demo/spreads"
import type { DesignScenario } from "../../scenarios"

/* D8 rd-design-several (Designer spec rd-design 5; hand-off 4.3; Studio `08`, `08b`, `08c`), pages 7–8 at Fit as
   Arrange shows them (`arranged`: the two small photos 88 `s1` and 89 `s2` under the hero on page 7, the empty frame
   on page 8). FH09: a marquee drawn from the table across the two small photos of page 7, both selected with their
   2 px lines, no group box yet, the inspector `2 frames`, `2 photos` (a still: it goes at the first press or key).
   FH10: the two photos and the empty frame of page 8 selected, the group's 1 px box and its eight handles around
   them. FH11: the same with the empty frame locked: its lock, the group's box around the two photos, and the status
   line's `The locked frame stays where it is` (a still). */

const s1 = ARRANGED_7_8.frames.find((f) => f.id === "s1")
const s2 = ARRANGED_7_8.frames.find((f) => f.id === "s2")
/** Studio `08b`: from the table under the page (x −0.03, y 1.075) to 62 % across `s2`, a third down `s1`. */
const marquee =
  s1 && s2
    ? { x: -0.03, y: s1.y + s1.h * 0.34, w: s2.x + s2.w * 0.62 + 0.03, h: 1.075 - s1.y - s1.h * 0.34 }
    : undefined
const three = ["s1", "s2", "hand-1"]

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 9,
    name: "Marquee",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["s1", "s2"], marquee },
  },
  { nn: 10, name: "Three frames", start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: three } },
  {
    nn: 11,
    name: "Three frames, one locked",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: three, locked: ["hand-1"], lockNote: true },
  },
]
