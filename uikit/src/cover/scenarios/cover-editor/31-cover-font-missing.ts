import { LATO } from "../../demo/fonts"
import type { CoverScenario } from "../../scenarios"

/* C19 `rd-cover-font-missing` (Designer spec rd-cover-1 4.9.5, 5; hand-off rd-cover-1 4.5): a book whose added font
   did not load as it opened; nothing is fetched. CV31 (`11h`, `40` 2.2) and CV32 (`40` 1.5): the title's font, its
   file not found or not readable, the Title font list open; CV33 (`40` 2.4): an added font the title does not use. */

export const scenarios: readonly CoverScenario[] = [
  {
    nn: 31,
    name: "Font did not load",
    start: { view: "cover", fontList: true, fonts: { added: [{ ...LATO, state: "gone" }], title: LATO.name } },
  },
  {
    nn: 32,
    name: "Font did not load: the file cannot be read",
    start: { view: "cover", fontList: true, fonts: { added: [{ ...LATO, state: "unread" }], title: LATO.name } },
  },
  {
    nn: 33,
    name: "Unloaded font that is not the title's",
    start: { view: "cover", fontList: true, fonts: { added: [{ ...LATO, state: "gone" }] } },
  },
]
