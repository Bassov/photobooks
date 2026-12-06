import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. IP01 (Studio `46` fig 4): no hosting yet: what publishing needs, `Connect hosting`, which
   closes the sheet and goes to Settings › Hosting. */
export const scenarios: readonly FinishScenario[] = [{ nn: 1, name: "No hosting", start: withUploads({ hosting: false }) }]
