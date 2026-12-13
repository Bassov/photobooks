import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. IP04 (Studio `44` fig 2): `Uploading changed files`, 64 %, `Publishing…` busy; it stands
   3 s, then runs on to Published. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 4, name: "Publishing", start: withUploads({ publish: { at: "run", pct: 64, stand: true } }) },
]
