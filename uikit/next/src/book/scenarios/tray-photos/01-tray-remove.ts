import { FOCUS } from "../../demo/book"
import { trayRemoveDemo } from "../../demo/TrayRemoveDemo"
import type { BookScenario } from "../../scenarios"

/* B15 rd-book-tray-remove: removing photos from the tray, the whole book in Arrange (hand-off 4.9, Studio `02i` and
   `33` row 2). As the Studio drew them, on the sample book (rd-demo-book 4, R1): the second unplaced tile (89) and
   the second and fourth photos (02 on pages 3–4, 04 on pages 5–6). */
const start = { mode: "arrange", view: "book", spread: FOCUS } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Tile under the pointer", start, demo: trayRemoveDemo({ hovered: "89" }) },
  { nn: 2, name: "Unplaced photos removed", start, demo: trayRemoveDemo({ removed: ["88", "89", "90"] }) },
  {
    nn: 3,
    name: "Three photos, two in frames",
    start,
    demo: trayRemoveDemo({ picked: ["89", "02", "04"], asking: ["89", "02", "04"] }),
  },
  { nn: 4, name: "One photo in a frame", start, demo: trayRemoveDemo({ picked: ["02"], asking: ["02"] }) },
]
