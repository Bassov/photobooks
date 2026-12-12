import type { CoverScenario } from "../../scenarios"

/** L4 `demo-wait-toast` (Designer Spec rd-demo-book-1 4, 7): the Cover screen when the cover's photograph (91) did
 *  not arrive. The photograph's area keeps its tone, the title, the spine and the back stand; one toast says it. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 55, name: "Cover photo did not load", start: { view: "cover" }, hold: { fail: ["91"] } },
]
