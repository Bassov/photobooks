import type { DesignView } from "../../demo/state"
import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D4 rd-design-move-size (Designer spec rd-design 4.5, 5). GR03: the hero's left edge caught by column 3, a still of
   its sizing (`05`) until the first press. GR06: `Snap` off, the hero selected: a drag across a column catches
   nothing and no magenta is drawn. Pages 7–8 at Fit. */
const SNAP_OFF: readonly DesignView[] = ["grid", "guides"]

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 3,
    name: "Snap to a column",
    start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], caught: { id: "hero", edge: "l" } },
  },
  { nn: 6, name: "Snap off", start: { spread: 3, views: SNAP_OFF, selected: ["hero"] } },
]
