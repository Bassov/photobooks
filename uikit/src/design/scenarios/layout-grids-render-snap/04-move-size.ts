import type { DesignView } from "../../demo/state"
import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D4 rd-design-move-size (Designer spec rd-design 4.5, 5). GR03: a frame's left edge caught by a column, a still of
   its sizing (`05`) until the first press; on the Thailand book (rule R2) `s2` (89) on column 5 of pages 7–8 as Arrange shows them (`arranged`). GR06: `Snap` off, the hero selected: a drag across a column catches
   nothing and no magenta is drawn. Pages 7–8 at Fit. */
const SNAP_OFF: readonly DesignView[] = ["grid", "guides"]

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 3,
    name: "Snap to a column",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["s2"], caught: { id: "s2", edge: "l" } },
  },
  { nn: 6, name: "Snap off", start: { spread: 3, views: SNAP_OFF, selected: ["hero"] } },
]
