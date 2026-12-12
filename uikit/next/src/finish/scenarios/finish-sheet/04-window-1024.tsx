import { ROWS_13B } from "../../demo/check"
import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N4 rd-finish-grow, N8 rd-finish-widths. FS04 (Studio `13g`): a window 1024 × 768, the narrow sheet (the book's
   side 352, the book 252) with the website card's folder chosen (SE02's start): the sheet 992 × 625.31. Over the
   four rows of `13b` (R3 of Designer Spec rd-demo-book 4: a list of warnings in Finish), as the Studio draws it. */
export const scenarios: readonly FinishScenario[] = [
  {
    nn: 4,
    name: "Window 1024",
    start: { ...withUploads({ folder: true }), check: ROWS_13B },
    window: { width: 1024, height: 768 },
  },
]
