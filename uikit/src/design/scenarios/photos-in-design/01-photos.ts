import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D18 rd-design-photos (Designer spec rd-design 5 `photos-in-design` PD01–PD05, 4.8; hand-off rd-design 4.7 *An empty
   frame*, 4.8, `05`, `05e`, `39`). Pages 7–8 at Fit; PD02, PD03 (the empty frame `Place photo…` fills) as Arrange
   shows them (`arranged`). Live: `Show photos` / `Hide photos`, `Place photo…` and the
   menu's rows pick from the tray, a placed photo's tooltip names its pages and its click goes there. */

export const scenarios: readonly DesignScenario[] = [
  { nn: 1, name: "One line", start: { spread: 3, views: DEFAULT_VIEWS } },
  {
    nn: 2,
    name: "Photos shown",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["hand-1"], photos: true },
  },
  {
    nn: 3,
    name: "Place photo…",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["hand-1"], photos: true, picking: true },
  },
  {
    nn: 4,
    name: "A placed photo under the pointer",
    start: { spread: 3, views: DEFAULT_VIEWS, photos: true, tipped: "07" },
  },
  { nn: 5, name: "Going to its place", start: { spread: 3, views: DEFAULT_VIEWS, photos: true, go: "05" } },
]
