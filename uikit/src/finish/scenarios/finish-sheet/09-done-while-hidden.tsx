import { hiddenStart } from "../../demo/hidden"
import type { FinishScenario } from "../../scenarios"

/* N7 rd-finish-button. FS09 (Studio `44` fig 8): the PDF was saved with the sheet closed; the button says `Finish`,
   the toast `The PDF is ready` with `Show` stands 8 s. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 9, name: "Done while hidden", start: hiddenStart({ at: "done", skipped: 0 }) },
]
