import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. IP05 (Studio `44` fig 3, `46` fig 5): the tick row, the address to copy, the counts,
   `Open site`. Shown once: closed and opened again, the card is at rest and says where the book is. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 5, name: "Published", start: withUploads({ publish: { at: "done" } }) },
]
