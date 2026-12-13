import { LATO } from "../../demo/fonts"
import type { CoverScenario } from "../../scenarios"

/** C16 `rd-cover-font-file` (Designer spec rd-cover-1 5 CV24, CV25; Studio `11f`, `40` 2.1, 2.3): the kit's sample
 *  font added to the book, the Title font list open. CV24: the title set in it (one step of the top bar's Undo);
 *  CV25: the title back in the design's face, the added font still under `In this book`. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 24, name: "Font added", start: { view: "cover", fontList: true, fonts: { added: [LATO], title: LATO.name } } },
  {
    nn: 25,
    name: "Added font the title does not use",
    start: { view: "cover", fontList: true, fonts: { added: [LATO] } },
  },
]
