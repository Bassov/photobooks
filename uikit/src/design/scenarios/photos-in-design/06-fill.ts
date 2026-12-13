import { trayPhoto } from "../../demo/photos"
import { ARRANGED_7_8, type DesignFrame, SPARE_PHOTO } from "../../demo/spreads"
import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D19 rd-design-fill-layouts (Designer spec rd-design 5 `photos-in-design`, PD06–PD09; hand-off 4.8, `39`): the
   tray's `Fill empty frames` and its toast, the button off with its reason, a layout stepped to by key. Pages 7–8
   (`spread: 3`) as Arrange shows them (`arranged`: the empty frame on page 8, four photos), the photos shown (but
   for PD09). */

/** Pages 7–8 after a fill: the empty frame on page 8 holds the tray's spare photo (90), the book has no empty frame
 *  left. */
const filled: readonly DesignFrame[] = ARRANGED_7_8.frames.map((f) => {
  const photo = trayPhoto(SPARE_PHOTO)
  return f.id === "hand-1" && photo ? { ...f, kind: "photo", photo } : f
})

const ARRANGED = { spread: 3, arranged: true, views: DEFAULT_VIEWS, photos: true } as const

export const scenarios: readonly DesignScenario[] = [
  { nn: 6, name: "Fill empty frames, one photo", start: { ...ARRANGED, fill: true } },
  {
    nn: 7,
    name: "Fill, frames left over",
    start: { ...ARRANGED, emptied: ["s1", "s2", "tall", "frame-1", "frame-2"], fill: true },
  },
  { nn: 8, name: "Fill off", start: { ...ARRANGED, frames: filled, fillTip: true } },
  {
    nn: 9,
    name: "A layout by key",
    start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, layout: "three-and-one", stepped: 1 },
  },
]
