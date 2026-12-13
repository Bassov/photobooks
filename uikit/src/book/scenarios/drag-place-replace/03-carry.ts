import { FOCUS } from "../../demo/book"
import { HERO_GRID } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* B5: photos in the pointer's hand on pages 7–8 (hand-off 4.3). DP03 (`03c`): the first unplaced tile held over
   the tall photo of page 8, 36 % across and 60 % down it, the frame lit, the tile at 20 %. DP06: the hero taken
   from its frame and held over the tall photo, the hero's frame at 32 %. The pointer takes the hand on, a click
   drops it, Esc puts it back. R2 (rd-demo-book 4): the one edit `Hero + grid` pressed on 7–8 (`HERO_GRID`: 05,
   88, 89, 06 and an empty frame), so the tray's first unplaced tile is 90. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 3,
    name: "Photo carried to a frame",
    start: {
      mode: "arrange",
      view: "spread",
      spread: FOCUS,
      book: HERO_GRID,
      carry: { from: { kind: "tray", ids: ["90"] }, over: 3, at: { x: 0.36, y: 0.6 } },
    },
  },
  {
    nn: 6,
    name: "Photo taken from a frame",
    start: {
      mode: "arrange",
      view: "spread",
      spread: FOCUS,
      book: HERO_GRID,
      carry: { from: { kind: "frame", frame: 0 }, over: 3 },
    },
  },
]
