import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. IP03 (hand-off 4.7, words): the book is already online: `“Thailand, summer 2026” is at
   photos.example.com. Publishing again sends what changed.`, `Publish`. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 3, name: "Already online", start: withUploads({ online: true }) },
]
