import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. IP06 (Studio `44` fig 4; the old kit's Failed timeout): Cloudflare did not answer in 30
   seconds, `12 of 40 files went up; trying again sends the rest.`, `Try again`. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 6, name: "Failed, no answer", start: withUploads({ publish: { at: "fail", why: "timeout" } }) },
]
