import { hiddenStart } from "../../demo/hidden"
import type { FinishScenario } from "../../scenarios"

/* N7 rd-finish-button. FS07 (Studio `13d`): the sheet closed while the PDF saves; the Finish button shows `46 %`
   with the ring, its tooltip `Saving the PDF, page 59 of 110` on hover; a click opens the sheet with the run. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 7, name: "Hidden", start: hiddenStart({ at: "run", pct: 46, stand: true }) },
]
