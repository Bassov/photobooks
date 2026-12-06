import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. SE04 (Studio `46` fig 6; the old kit's Exported): the tick row, how to look at it,
   `npx serve dist` to copy, no button. Shown once: closed and opened again, the card is at rest with its folder. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 4, name: "Saved", start: withUploads({ folder: true, site: { at: "done" } }) },
]
