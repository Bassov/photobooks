import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. IP07 (Studio `13f`; the old kit's Failed key): Cloudflare does not recognise the key,
   `Open Hosting settings`, which closes the sheet and goes to Settings › Hosting. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 7, name: "Failed, the key", start: withUploads({ publish: { at: "fail", why: "key" } }) },
]
