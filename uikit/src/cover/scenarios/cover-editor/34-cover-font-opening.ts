import { FOCUS } from "../../../book/demo/book"
import { SAMPLE_MISSING } from "../../../frame/demo/sampleBook"
import type { CoverAt } from "../../demo/cover"
import type { FontStart } from "../../demo/CoverDemo"
import { LATO } from "../../demo/fonts"
import type { CoverScenario } from "../../scenarios"
import { MISSING_COVER } from "./03-cover-no-photo"

/* C20 `rd-cover-font-opening` (Designer specs rd-cover-1 4.9.5, 5 and rd-cover-3 3.1, 4.10.1, 5; hand-offs rd-cover-1
   4.5, rd-cover-3 4.1): the whole book of a book whose title font did not load. CV34 (`40` 3.1): the book opens, the
   two-line toast with `Show`; with missing photos too (D10.11: the state the two toasts are checked in) the photos'
   toast stands above it. CV35 (`40` 2.5), CV47 (`02k`, `42` 1.4), CV48 (`42` 1.5): the Cover cell's one note. */
const at = (cover: CoverAt) => cover
const lost: FontStart = { added: [{ ...LATO, state: "gone" }], title: LATO.name }
const book = { mode: "arrange", view: "book", spread: FOCUS } as const

export const scenarios: readonly CoverScenario[] = [
  { nn: 34, name: "Book opens: the title font did not load", start: { ...book, fonts: { ...lost, opens: true } } },
  {
    nn: 34,
    name: "Book opens: photos missing, title font did not load",
    start: { ...book, missing: SAMPLE_MISSING, fonts: { ...lost, opens: true } },
  },
  { nn: 35, name: "Whole book: font missing", start: { ...book, fonts: lost } },
  {
    nn: 47,
    name: "Whole book: font missing, no photo",
    start: { ...book, ...at({ photoState: "none" }), fonts: lost },
  },
  {
    nn: 48,
    name: "Whole book: font missing, photo missing",
    start: { ...book, ...at(MISSING_COVER), fonts: lost },
  },
]
