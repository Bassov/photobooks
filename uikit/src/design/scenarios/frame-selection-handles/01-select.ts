import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D3 rd-design-select (Designer spec rd-design 5). FH01: the hero on page 7 selected, its 2 px line and eight
   handles (`05c` without the menu). FH02: `s1` under the pointer, its 1 px line, nothing selected (`37` 1.1). Both on
   pages 7–8 at Fit. The small frames are `16-small-frames.ts`. */
export const scenarios: readonly DesignScenario[] = [
  { nn: 1, name: "Frame selected", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"] } },
  { nn: 2, name: "Under the pointer", start: { spread: 3, views: DEFAULT_VIEWS, hover: "s1" } },
]
