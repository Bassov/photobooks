import { withPdf } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N5 rd-finish-pdf-run. PE11 (Designer spec rd-finish 5, hand-off 4.6; the old kit's Imposing): a booklet of 2
   pages a side, `Sheet 3 of 7`, 72 %; it stands 3 s, then runs on to Done. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 11, name: "Imposing", start: withPdf({ at: "run", pct: 72, stand: true }, "2 pages a side") },
]
