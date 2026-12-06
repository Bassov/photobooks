import { withPdf } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N5 rd-finish-pdf-run. PE14 (Designer spec rd-finish 5, `46` fig 2; the old kit's skipped photos): the two files
   and the triangle row: 2 photos could not be read and print as empty frames. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 14, name: "Ready, photos not read", start: withPdf({ at: "done", skipped: 2 }) },
]
