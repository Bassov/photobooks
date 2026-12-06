import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. SE06 (hand-off 4.6): `Polka cannot write to “Sites”…`, `Try again`. */
export const scenarios: readonly FinishScenario[] = [
  {
    nn: 6,
    name: "Failed, no access",
    start: withUploads({ folder: true, site: { at: "fail", why: "access" } }),
  },
]
