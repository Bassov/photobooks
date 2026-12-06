import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D1 rd-design-surface. GR01 (Designer spec rd-design 5, hand-off `05`): pages 7–8 at Fit with the grid on, the
   master's items dashed with their tags, nothing selected. Without rulers until D2 brings them. */
export const scenarios: readonly DesignScenario[] = [
  { nn: 1, name: "Grid on", start: { spread: 3, views: DEFAULT_VIEWS } },
]
