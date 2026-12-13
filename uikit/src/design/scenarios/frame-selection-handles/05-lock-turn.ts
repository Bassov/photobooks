import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"
import { scenarios as small } from "./16-small-frames"

/* D6 rd-design-lock-turn (Designer spec rd-design 5, addendum rd-masters-1 5; Studio `05d`, `37` 1.4, `53` 2.3,
   2.4), pages 7–8 at Fit (FH18, FH19 as Arrange shows them, `arranged`, as FH17). FH05: the hero locked and selected, its 2 px line, no handles, the lock inside its top
   right corner and the locked sentence on the status line (a still: it goes at the first press or key). FH06: `s1`
   turned 4°, selected: photo, line and eight handles turned. FH18, FH19: FH17's photo 40 × 16 mm (one short side)
   locked, its lock outside the right edge; and turned 8° with its four handles. */

const short = small.find((s) => s.nn === 17)?.start.extra ?? []

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 5,
    name: "Locked",
    start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], locked: ["hero"], lockNote: true },
  },
  { nn: 6, name: "Turned 4°", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["s1"], angles: { s1: 4 } } },
  {
    nn: 18,
    name: "Small and locked",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["short"], locked: ["short"], extra: short },
  },
  {
    nn: 19,
    name: "One short side, turned 8°",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["short"], angles: { short: 8 }, extra: short },
  },
]
