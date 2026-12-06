import type { BookScenario } from "../../scenarios"

/* B5: photos in the pointer's hand on pages 7–8 (hand-off 4.3). DP03 (`03c`): the first unplaced tile (08) held over
   the tall photo of page 8, 36 % across and 60 % down it, the frame lit, the tile at 20 %. DP06: the hero taken
   from its frame and held over the tall photo, the hero's frame at 32 %. The pointer takes the hand on, a click
   drops it, Esc puts it back. */
export const scenarios: readonly BookScenario[] = [
  {
    nn: 3,
    name: "Photo carried to a frame",
    start: {
      mode: "arrange",
      view: "spread",
      spread: 3,
      carry: { from: { kind: "tray", ids: ["08"] }, over: 3, at: { x: 0.36, y: 0.6 } },
    },
  },
  {
    nn: 6,
    name: "Photo taken from a frame",
    start: { mode: "arrange", view: "spread", spread: 3, carry: { from: { kind: "frame", frame: 0 }, over: 3 } },
  },
]
