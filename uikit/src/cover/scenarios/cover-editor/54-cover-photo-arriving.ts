import type { CoverScenario } from "../../scenarios"

/** L3 `demo-wait-cover-start` (Designer Spec rd-demo-book-1 7, 8 check 6; Studio `76`): the Cover screen while the
 *  cover's photograph (91) has not arrived. The photograph's area waits in its tone, the title, the spine and the
 *  back are drawn at once; the Whole book's Cover cell waits the same way. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 54, name: "Cover photo arriving", start: { view: "cover" }, hold: { late: ["91"] } },
]
