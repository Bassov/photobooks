import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D12 rd-design-inspector-spread. IN02 `Spread` (Designer spec rd-design 5, hand-off `06`): pages 7–8 with nothing
   selected, the inspector's Spread panel: Master with two things changed, Grid `Custom` with the inside margin of
   its own, Background. */
export const scenarios: readonly DesignScenario[] = [{ nn: 2, name: "Spread", start: { spread: 3, views: DEFAULT_VIEWS } }]
