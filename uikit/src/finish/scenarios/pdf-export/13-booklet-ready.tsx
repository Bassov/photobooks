import { withPdf } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N5 rd-finish-pdf-run. PE13 (Designer spec rd-finish 5, `46` fig 1; the old kit's 2-up ready): a booklet of 2
   pages a side, one file, how to print and fold it, `Open PDF`. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 13, name: "Booklet ready", start: withPdf({ at: "done", skipped: 0 }, "2 pages a side") },
]
