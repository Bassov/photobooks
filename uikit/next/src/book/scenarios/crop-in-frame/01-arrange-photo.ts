import type { BookScenario } from "../../scenarios"

/* B8: CR01 the hero photo of pages 7–8 selected with its bar (`03`); CR02 the same photo at Zoom 160 %, moved
   right and down (`03d`: translate 9 %, 11 %), the status line held. */
export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Photo selected", start: { mode: "arrange", view: "spread", spread: 3, selected: 0 } },
  {
    nn: 2,
    name: "Photo moved",
    start: {
      mode: "arrange",
      view: "spread",
      spread: 3,
      selected: 0,
      crops: [{ zoom: 160, x: 0.09, y: 0.11, turn: 0 }],
      moving: true,
    },
  },
]
