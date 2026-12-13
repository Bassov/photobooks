import { withPdf } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N5 rd-finish-pdf-run. PE12 (Designer spec rd-finish 5, `13e`; the old kit's PDF ready): the two files, where
   they are, `Open pages` and `Open cover`. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 12, name: "PDF ready", start: withPdf({ at: "done", skipped: 0 }) },
]
