import { AT_REST } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* Round 98, M292 (Designer parity rd-prod-w6 p1): FS01 with an A5 portrait book, 14.8 × 21 cm: the book's box takes
   its proportion at height 225, 158.57 × 225, centred where the sample's 300 × 225 stands, the crop marks on it. */
export const scenarios: readonly FinishScenario[] = [
  {
    nn: 12,
    name: "A5 portrait",
    start: { ...AT_REST, facts: ["14.8 × 21 cm", "110 pages", "Generic print shop"] },
  },
]
