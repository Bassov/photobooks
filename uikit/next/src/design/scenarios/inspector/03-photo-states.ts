import type { PhotoStart } from "../../demo/inspector"
import { DEFAULT_VIEWS, type DesignStart } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D10 rd-design-photo-states. The Photo section's states (Designer spec rd-design 3 row PhotoSection, 4.7, 5; hand-off
   4.7, `05e`, `38`), each on pages 7–8 with its frame selected:
   IN03 Empty frame: the empty frame on page 8 (`Empty frame`, `Page 8`, Photo and Frame, no Caption);
   IN04 A small file: the hero as `38`'s 760 × 507 px picture, 121 ppi at 159 mm, under the shop's 150;
   IN05 A missing file: the hero's file gone from the book's folder (rd-book's missing frame on the page too);
   IN06 Adjust opened: `38`'s panel, the small file with Adjust opened at +12, 0, −8. */

const at = (selected: string, photo?: PhotoStart): DesignStart & { photo?: PhotoStart } => ({
  spread: 3,
  views: DEFAULT_VIEWS,
  selected: [selected],
  ...(photo ? { photo } : {}),
})

export const scenarios: readonly DesignScenario[] = [
  { nn: 3, name: "Empty frame", start: at("hand-1") },
  { nn: 4, name: "A small file", start: at("hero", { small: true }) },
  { nn: 5, name: "A missing file", start: at("hero", { missing: true }) },
  {
    nn: 6,
    name: "Adjust opened",
    start: at("hero", { small: true, adjust: { Brightness: 12, Contrast: 0, Saturation: -8 } }),
  },
]
