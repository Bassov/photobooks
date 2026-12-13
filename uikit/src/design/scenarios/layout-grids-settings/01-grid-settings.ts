import type { InspectorStart } from "../../demo/spreadPanel"
import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D12 rd-design-inspector-spread. GS01–GS04 (Designer spec rd-design 5; hand-off `06`, `06c`, `38`): the spread's
   grid in the inspector, nothing selected. GS01 pages 7–8, `Custom`; GS02 pages 11–12 at rest, `From master`, the
   numbers read; GS03 a spread with no master, its own grid from the book's numbers; GS04 pages 7–8 to type a number
   outside its range (Columns 99 becomes 12 when the field is left). `panel` is the Spread panel's part of the start. */

const noMaster: InspectorStart = { spread: 3, views: DEFAULT_VIEWS, panel: { master: null } }

export const scenarios: readonly DesignScenario[] = [
  { nn: 1, name: "Spread grid, Custom", start: { spread: 3, views: DEFAULT_VIEWS } },
  { nn: 2, name: "From master", start: { spread: 5, views: DEFAULT_VIEWS } },
  { nn: 3, name: "A spread with no master", start: noMaster },
  { nn: 4, name: "A number outside its range", start: { spread: 3, views: DEFAULT_VIEWS } },
]
