import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. SE03 (hand-off 4.6; the old kit's Exporting): `Rendering pages`, 42 %, `Saving website…`
   busy; it stands 3 s, then runs on to Saved. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 3, name: "Saving", start: withUploads({ folder: true, site: { at: "run", pct: 42, stand: true } }) },
]
