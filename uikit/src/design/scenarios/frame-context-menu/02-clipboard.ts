import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D15 rd-design-clipboard (Designer spec rd-design 5 `frame-context-menu`, FM07–FM10; hand-off rd-design 4.4; Studio
   `39`). Pages 7–8 at Fit; each opens with its command done on the selection through the demo's own code: the
   group of `08` copied, its sentence on the status line until the first press or key (FM07); the group copied and
   pasted, the copies 5 mm down and to the right and selected (FM08); the hero deleted, its toast with `Undo`
   (FM09); the group deleted, two photos back in the tray (FM10). The group (the two photos under the hero and the
   empty frame) stands on pages 7–8 as Arrange shows them (`arranged`); the hero alone on the book's own. */

const GROUP = ["s1", "s2", "hand-1"] as const
const ARRANGED = { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: GROUP } as const

export const scenarios: readonly DesignScenario[] = [
  { nn: 7, name: "Copied", start: { ...ARRANGED, did: "copy" } },
  { nn: 8, name: "Pasted on the same spread", start: { ...ARRANGED, did: "paste" } },
  { nn: 9, name: "Frame deleted", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], did: "delete" } },
  { nn: 10, name: "Three frames deleted", start: { ...ARRANGED, did: "delete" } },
]
