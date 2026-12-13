import type { PhotoStart } from "../../demo/inspector"
import { DEFAULT_VIEWS, type DesignStart } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D10 rd-design-photo-states. The Photo section's states (Designer spec rd-design 3 row PhotoSection, 4.7, 5; hand-off
   4.7, `05e`, `38`), each with its frame selected:
   IN03 Empty frame: the empty frame on page 8 of pages 7–8 as Arrange shows them (`arranged`; `Empty frame`,
         `Page 8`, Photo and Frame, no Caption);
   IN04 A small file: the book's own low photo, 87 (3024 × 1134 px) across pages 107–108, 137 ppi, under the shop's
         150 (Designer Spec rd-demo-book 4 "Inspector photo");
   IN05 A missing file: 06 of pages 7–8 (`s1`, page 8; Spec rd-demo-book 4) gone from the book's folder (rd-book's missing frame on the page too);
   IN06 Adjust opened: 87 on pages 107–108 with Adjust opened at +12, 0, −8. */

/** Pages 7–8 and 107–108 by their index in the book. */
const PAGES_7_8 = 3
const PAGES_107_108 = 53

const at = (spread: number, selected: string, photo?: PhotoStart): DesignStart & { photo?: PhotoStart } => ({
  spread,
  views: DEFAULT_VIEWS,
  selected: [selected],
  ...(photo ? { photo } : {}),
})

export const scenarios: readonly DesignScenario[] = [
  { nn: 3, name: "Empty frame", start: { ...at(PAGES_7_8, "hand-1"), arranged: true } },
  { nn: 4, name: "A small file", start: at(PAGES_107_108, "frame-1") },
  { nn: 5, name: "A missing file", start: at(PAGES_7_8, "s1", { missing: true }) },
  {
    nn: 6,
    name: "Adjust opened",
    start: at(PAGES_107_108, "frame-1", { adjust: { Brightness: 12, Contrast: 0, Saturation: -8 } }),
  },
]
