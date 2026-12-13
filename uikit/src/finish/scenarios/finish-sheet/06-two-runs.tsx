import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. FS06 (Studio `44` figs 2, 5; hand-off 4.4): the PDF at 46 % beside Publish at 64 %; the
   website waits (`Choose folder…` off with its tooltip). Each stands 3 s, then runs on. */
export const scenarios: readonly FinishScenario[] = [
  {
    nn: 6,
    name: "Two runs",
    start: withUploads({
      pdf: { at: "run", pct: 46, stand: true },
      publish: { at: "run", pct: 64, stand: true },
    }),
  },
]
