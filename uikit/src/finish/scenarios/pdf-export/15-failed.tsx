import { withPdf } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N5 rd-finish-pdf-run. PE15 (Designer spec rd-finish 5, `46` fig 3; the old kit's Failed): `The PDF was not
   saved`, no access to the library folder, the yellow `Try again`. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 15, name: "Failed", start: withPdf({ at: "fail", why: "access" }) },
]
