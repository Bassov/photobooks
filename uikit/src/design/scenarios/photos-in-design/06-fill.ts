import { MORE_PHOTOS, withMoreFrames } from "../../demo/more78"
import { trayPhoto } from "../../demo/photos"
import { bookSpread, type DesignFrame } from "../../demo/spreads"
import { DEFAULT_VIEWS } from "../../demo/state"
import type { DesignScenario } from "../../scenarios"

/* D19 rd-design-fill-layouts (Designer spec rd-design 5 `photos-in-design`, PD06–PD09; hand-off 4.8, `39`): the
   tray's `Fill empty frames` and its toast, the button off with its reason, a layout stepped to by key. Pages 7–8
   (`spread: 3`), the photos shown. */

/** Pages 7–8 after a fill: the empty frame on page 8 holds the tray's spare photo (89), the book has no empty frame
 *  left. */
const filled: readonly DesignFrame[] = withMoreFrames(bookSpread(3).frames).map((f) => {
  const photo = trayPhoto(MORE_PHOTOS.spare)
  return f.id === "hand-1" && photo ? { ...f, kind: "photo", photo } : f
})

export const scenarios: readonly DesignScenario[] = [
  { nn: 6, name: "Fill empty frames, one photo", start: { spread: 3, views: DEFAULT_VIEWS, photos: true, fill: true } },
  {
    nn: 7,
    name: "Fill, frames left over",
    start: { spread: 3, views: DEFAULT_VIEWS, photos: true, emptied: ["s1", "s2", "tall", "frame-1", "frame-2"], fill: true },
  },
  { nn: 8, name: "Fill off", start: { spread: 3, views: DEFAULT_VIEWS, photos: true, frames: filled, fillTip: true } },
  {
    nn: 9,
    name: "A layout by key",
    start: { spread: 3, views: DEFAULT_VIEWS, layout: "three-and-one", stepped: 1 },
  },
]
