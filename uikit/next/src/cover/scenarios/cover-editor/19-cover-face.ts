import { FOCUS } from "../../../book/demo/book"
import type { CoverScenario } from "../../scenarios"

/* C1 rd-cover-face (Designer spec rd-cover 5, 6; Studio `35` 3.4). CV19: the whole book in Arrange, its Cover and
   Back cover cells drawn by `CoverFace`: the front of *Photo all over* and the back with its text at the cell's
   scale; under the pointer they lift as a spread does, with no Shuffle and no "…". */
export const scenarios: readonly CoverScenario[] = [
  { nn: 19, name: "Whole book: back cover", start: { mode: "arrange", view: "book", spread: FOCUS } },
]
