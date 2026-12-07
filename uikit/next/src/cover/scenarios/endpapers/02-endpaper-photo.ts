import { FOCUS } from "../../../book/demo/book"
import type { CoverScenario } from "../../scenarios"

/* C10 rd-cover-endpaper-photo (Designer spec rd-cover 3 `EndpaperSheet` and the cells' row, 4.5, 5; rd-cover-2
   4.10.1; Studio `34b`, `35` row 3). The sample photo (salt-water 38) across the front endpaper, selected (EP02) and
   at rest (EP03); carried from the tray over the plain sheet (EP05); just removed, the toast standing (EP06); the
   whole book with the photo on both endpaper cells, the switch on (EP08). */
export const scenarios: readonly CoverScenario[] = [
  { nn: 2, name: "With a photo, selected", start: { view: "endpaper", side: "front", photo: { selected: true } } },
  { nn: 3, name: "With a photo", start: { view: "endpaper", side: "front", photo: {} } },
  { nn: 5, name: "Photo carried over the sheet", start: { view: "endpaper", side: "front", carry: true } },
  { nn: 6, name: "Photo removed", start: { view: "endpaper", side: "front", photo: { removed: true } } },
  {
    nn: 8,
    name: "Whole book: endpaper cells",
    start: { mode: "arrange", view: "book", spread: FOCUS, endpaper: {} },
  },
]
