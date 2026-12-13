import { ALL_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D1 rd-design-surface, D2 rd-design-view. GR01 (Designer spec rd-design 5, hand-off `05`): pages 7–8 at Fit with
   the grid, the guides and the rulers on, the master's items dashed with their tags, nothing selected. */
export const scenarios: readonly DesignScenario[] = [{ nn: 1, name: "Grid on", start: { spread: 3, views: ALL_VIEWS } }]
