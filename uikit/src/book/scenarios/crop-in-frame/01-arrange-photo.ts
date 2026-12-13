import { FOCUS } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/* B8: CR01 a photo of pages 7–8 selected with its bar (`03`); CR02 the same photo at Zoom 160 %, moved right and
   down (`03d`: translate 9 %, 11 %), the status line held. R1 (rd-demo-book 3, row crop-in-frame): the sample book
   as it is, pages 7–8 its own `Custom, 2 frames`; the photo is 06 (frame 1), which its frame trims, so a drag has
   room; Zoom starts at 100. */
const SIX = 1

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Photo selected", start: { mode: "arrange", view: "spread", spread: FOCUS, selected: SIX } },
  {
    nn: 2,
    name: "Photo moved",
    start: {
      mode: "arrange",
      view: "spread",
      spread: FOCUS,
      selected: SIX,
      crops: [undefined, { zoom: 160, x: 0.09, y: 0.11, turn: 0 }],
      moving: true,
    },
  },
]
