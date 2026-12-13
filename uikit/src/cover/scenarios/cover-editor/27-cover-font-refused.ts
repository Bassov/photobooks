import { fontWords, refusedToast } from "../../demo/fontWords"
import type { CoverScenario } from "../../scenarios"

/* C18 `rd-cover-font-refused` (Designer spec rd-cover-1 4.9.1, 4.9.4, 5; hand-off rd-cover-1 4.4): a chosen file
   that adds no font. In the open list its words stand at the foot (CV27 `11g`, CV28 and CV29 board `40` 1.3, 1.4);
   after the list closed, a plain toast (CV30, board `40` 3.2). A live refusal starts from `Title font list`. */

export const scenarios: readonly CoverScenario[] = [
  {
    nn: 27,
    name: "Not a font file: a zip archive",
    start: { view: "cover", fontList: true, fonts: { added: [], refused: fontWords("zip", "Lato.zip") } },
  },
  {
    nn: 28,
    name: "Not a font file: another file",
    start: { view: "cover", fontList: true, fonts: { added: [], refused: fontWords("other", "IMG_4821.jpg") } },
  },
  {
    nn: 29,
    name: "Font file that cannot be read",
    start: { view: "cover", fontList: true, fonts: { added: [], refused: fontWords("broken", "Lato-Regular.ttf") } },
  },
  {
    nn: 30,
    name: "File refused after the list closed",
    start: { view: "cover", fonts: { added: [], toast: refusedToast("zip", "Lato.zip") } },
  },
]
