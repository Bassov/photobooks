import { FOCUS } from "../../../book/demo/book"
import type { CoverScenario } from "../../scenarios"

/* C9 rd-cover-endpaper (Designer spec rd-cover 3 `EndpaperSheet`, `EndpaperBar`, `BarSwitch`, 4.5, 5; rd-cover-2 4.6,
   5; Studio `34`, `34c`, `41` row 4). The plain front endpaper (EP01); the back one, its switch on and off (EP04,
   EP07); the words on a dark and on the blue book's tint (EP09, EP10); the whole book of a dark book (EP11). The
   near-black and the blue are the Cover bar's sixth and second colours. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 1, name: "Plain", start: { view: "endpaper", side: "front" } },
  { nn: 4, name: "Back endpaper", start: { view: "endpaper", side: "back" } },
  { nn: 7, name: "Switch off: the back differs", start: { view: "endpaper", side: "back", same: false } },
  { nn: 9, name: "Plain, dark book", start: { view: "endpaper", side: "front", colour: "#1d1d1f" } },
  { nn: 10, name: "Plain, the blue book", start: { view: "endpaper", side: "front", colour: "#1f5a73" } },
  {
    nn: 11,
    name: "Whole book: cells of a dark book",
    start: { mode: "arrange", view: "book", spread: FOCUS, colour: "#1d1d1f" },
  },
]
