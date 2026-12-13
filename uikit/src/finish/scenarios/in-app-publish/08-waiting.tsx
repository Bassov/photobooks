import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. IP08 (hand-off 4.4): the website is being saved (42 %): `Publish` is off, its tooltip
   `Publishing waits until the website is saved`; it comes back when the website is saved. */
export const scenarios: readonly FinishScenario[] = [
  {
    nn: 8,
    name: "Waiting",
    start: withUploads({ folder: true, site: { at: "run", pct: 42, stand: true } }),
  },
]
