import { withPdf } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N5 rd-finish-pdf-run. PE10 (Designer spec rd-finish 5, `13c`; the old kit's Exporting): `Page 14 of 26`, 46 %,
   `Saving PDF…` busy; it stands 3 s, then runs on to Done. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 10, name: "Saving", start: withPdf({ at: "run", pct: 46, stand: true }) },
]
