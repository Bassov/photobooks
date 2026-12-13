import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D14 rd-design-menu (Designer spec rd-design 5 `frame-context-menu`, FM01–FM06; hand-off rd-design 4.4; Studio
   `05c`, `39`, `08`). Pages 7–8 at Fit, the menu open and live: beside the frame as `05c` puts it (FM01–FM04, `39`
   draws the menus alone), beside the group with its foot by the group's bottom as `08` (FM05), at the hero's lower
   left corner as `Shift F10` opens it (FM06). Nothing is copied yet (D15), so `Paste` is off. A photo frame is the
   book's own spread; the empty frame, the Title and the group of three stand on pages 7–8 as Arrange shows them
   (`arranged`, hand-off switch-accept C2). */

export const scenarios: readonly DesignScenario[] = [
  { nn: 1, name: "Photo frame", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], menu: "beside" } },
  {
    nn: 2,
    name: "Empty frame",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["hand-1"], menu: "beside" },
  },
  {
    nn: 3,
    name: "Text frame",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["text"], menu: "beside" },
  },
  {
    nn: 4,
    name: "Locked frame",
    start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], locked: ["hero"], menu: "beside" },
  },
  {
    nn: 5,
    name: "Three frames",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["s1", "s2", "hand-1"], menu: "beside-low" },
  },
  { nn: 6, name: "From the keyboard", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], menu: "corner" } },
]
