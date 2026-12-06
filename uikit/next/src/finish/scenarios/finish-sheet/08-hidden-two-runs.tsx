import { hiddenStart } from "../../demo/hidden"
import type { FinishScenario } from "../../scenarios"

/* N7 rd-finish-button. FS08 (Studio `44` fig 7): the PDF at 46 % and Publish at 64 % with the sheet closed; the
   button shows the lower number, its tooltip both sentences, the PDF's first. */
export const scenarios: readonly FinishScenario[] = [
  {
    nn: 8,
    name: "Hidden, two runs",
    start: hiddenStart({ at: "run", pct: 46, stand: true }, { at: "run", pct: 64, stand: true }),
  },
]
