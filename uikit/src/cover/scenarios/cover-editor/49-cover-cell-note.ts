import { FOCUS } from "../../../book/demo/book"
import type { CoverAt } from "../../demo/cover"
import type { FontStart } from "../../demo/CoverDemo"
import { LATO } from "../../demo/fonts"
import type { CoverScenario } from "../../scenarios"

/* C22 `rd-cover-cell-note` (Designer spec rd-cover-3 3.2, 4.10.2, 4.10.3, 5; hand-off rd-cover-3 4.2, 4.3): CV47's
   book (the title font did not load, no photo). CV49 (`02l`): in a window of 1280 × 800 the Cover cell is 234 wide,
   under 248, so its note is ▲ `font`. CV50 (`02k`): the cell lifted under the pointer with the note's tooltip open;
   with a font of 39 letters (D10.11: the state 4.10.3's one line is checked in) the tooltip is one line, kept 12 px
   inside a window of 1280. */
const at = (cover: CoverAt) => cover
const lost: FontStart = { added: [{ ...LATO, state: "gone" }], title: LATO.name }
const LONG = "Source Serif 4 Variable Semibold Italic"
const long: FontStart = {
  added: [{ ...LATO, name: LONG, file: "SourceSerif4Variable-SemiboldItalic.ttf", state: "gone" }],
  title: LONG,
}
const book = { mode: "arrange", view: "book", spread: FOCUS, ...at({ photoState: "none" }) } as const

export const scenarios: readonly CoverScenario[] = [
  { nn: 49, name: "Whole book, narrow cell", start: { ...book, fonts: lost, window: { width: 1280, height: 800 } } },
  { nn: 50, name: "Cover note under the pointer", start: { ...book, fonts: lost, tip: true } },
  { nn: 50, name: "Cover note under the pointer: a long font name", start: { ...book, fonts: long, tip: true } },
]
