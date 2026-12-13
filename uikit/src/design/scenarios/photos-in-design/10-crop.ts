import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D20 rd-design-crop (Designer spec rd-design 5 `photos-in-design` PD10, 4.5; hand-off rd-design 4.5 *Crop*, `37` row
   3). Pages 7–8 at Fit: the hero in crop, its photo zoomed to 140 % and moved right and down inside the frame (the
   hero, 05, fills page 7 from the paper's edge: its whole photo reaches over page 8, on the screen). A live still: drag, arrows and the wheel move it on; Esc ends it with the hero selected.
   D32 rd-design-crop-corners (Designer spec rd-design-3 4: PD11–PD13): the photo sized by a corner of its extent,
   a fitted photo in crop, a turned frame in crop. */

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 10,
    name: "The photo moved in its frame",
    start: { spread: 3, views: DEFAULT_VIEWS, selected: ["hero"], crop: { id: "hero", zoom: 140, x: 0.15, y: 0.17 } },
  },
  {
    nn: 11,
    // PD10 after its se corner dragged by (+40, +30)
    name: "The photo sized by a corner",
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["hero"],
      crop: { id: "hero", zoom: 147.5758, x: 0.187879, y: 0.207879 },
    },
  },
  {
    nn: 12,
    name: "A fitted photo in crop",
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["hero"],
      fits: { hero: "fit" },
      crop: { id: "hero", zoom: 100, x: 0, y: 0 },
    },
  },
  {
    nn: 13,
    name: "A turned frame in crop",
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["hero"],
      angles: { hero: 8 },
      crop: { id: "hero", zoom: 130, x: 0.05, y: -0.04 },
    },
  },
]
