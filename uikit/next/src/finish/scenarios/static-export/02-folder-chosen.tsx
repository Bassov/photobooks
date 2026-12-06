import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. SE02 (Studio `13g`; the old kit's Options): `Goes into Sites/dist…`, the books it holds,
   `Change folder…`, `Save website`. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 2, name: "Folder chosen", start: withUploads({ folder: true }) },
]
