import { SPREAD_MM } from "../../demo/spreads"
import { ALL_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D2 rd-design-view (Designer spec rd-design 4.0, 4.10, 5; hand-off 4.7 "The view switches", `06c`; rd-masters 4:
   a master's guide on a spread). GR02: pages 11–12, everything from master A, the four switches off: the page is the
   page, the master's items keep their dashed line and tag. GR07: pages 7–8 with the rulers on: pull a guide out of
   a ruler, move it, drop it back on its ruler and it is gone. GR08: master A's guide across at 14 mm (`Guide at
   14 mm, across`): it does not move, a drag says `Guide locked`. */
export const scenarios: readonly DesignScenario[] = [
  { nn: 2, name: "All switches off", start: { spread: 5, views: [] } },
  { nn: 7, name: "A guide moved and taken away", start: { spread: 3, views: ALL_VIEWS } },
  {
    nn: 8,
    name: "A master's guide",
    start: {
      spread: 3,
      views: ALL_VIEWS,
      guides: [{ id: "master-across", axis: "h", at: 14 / SPREAD_MM.h, locked: true }],
    },
  },
]
