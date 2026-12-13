import { withUploads } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N6 rd-finish-uploads. SE07 (Studio `44` fig 5): the book is being published (64 %): `Choose folder…` is off, its
   tooltip `Saving the website waits until the book is published`; it comes back when the book is online. */
export const scenarios: readonly FinishScenario[] = [
  { nn: 7, name: "Waiting", start: withUploads({ publish: { at: "run", pct: 64, stand: true } }) },
]
