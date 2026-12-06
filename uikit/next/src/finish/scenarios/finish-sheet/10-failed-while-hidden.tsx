import { hiddenStart } from "../../demo/hidden"
import type { FinishScenario } from "../../scenarios"

/* N7 rd-finish-button. FS10 (Studio `44` figs 9, 10): the PDF failed with the sheet closed; the two-line toast with
   the triangle and `Show`, the triangle in the button until the sheet has been opened. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 10, name: "Failed while hidden", start: hiddenStart({ at: "fail", why: "access" }) },
]
