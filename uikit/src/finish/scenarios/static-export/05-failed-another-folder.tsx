import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. SE05 (Studio `46` fig 7; the old kit's Failed): the folder is not a Polka website and was
   left as it is, `Choose folder…`. */
export const scenarios: readonly FinishScenario[] = [
  {
    nn: 5,
    name: "Failed, another folder",
    start: withUploads({ folder: true, site: { at: "fail", why: "foreign" } }),
  },
]
