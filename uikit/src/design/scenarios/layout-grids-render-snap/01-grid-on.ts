import { ALL_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D1 rd-design-surface, D2 rd-design-view. GR01 (Designer spec rd-design 5, hand-off `05`): pages 7–8 at Fit with
   the grid, the guides and the rulers on, the master's items dashed with their tags, nothing selected; as Arrange
   shows them (`arranged`), so the empty frame shows its ground and words over the grid. */
export const scenarios: readonly DesignScenario[] = [
  { nn: 1, name: "Grid on", start: { spread: 3, arranged: true, views: ALL_VIEWS } },
]
