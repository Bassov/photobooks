## Decisions

1. `PhotoInFrame` takes the photo (`src`, `focus`); `usePhotoRatio(paperSrc(src))` gives the ratio. Missing file or
   ratio unread: no layer.
2. Pale layer: `.pk-pif-extent`, the frame's place turned `angle`, in `.pk-ontable-paper` (does not clip), holding
   D31's `PhotoExtent` on the whole box; `contain = false` (Arrange has no Fit or styled frames).
3. Presses: a `.pk-pif-at` box on `extentPlace(e)` with D32's `ExtentCorners`, inside `.pk-pif`. Events bubble to
   the ring's handlers (frame middle kept); Arrange's `closest(".pk-pif")` skips them. Wheel only over the frame.
4. Corner drag: `sized(…)` via `onMove`; `onGesture("move")` shows `MOVING` (`BookDemo.tsx` 128, already
   `The photo moves inside its frame. Drag a corner to size it`, as a move does); `onMoved(from)` once at release.
5. `PhotoBar` gets `Math.round(crop.zoom)`.
6. UI tokens: none new; the layer reuses `PhotoExtent.css` (`--ink`, `--surface`); new CSS is position / z-index only.

## Touch-set & Test Plan

| File                                                | Why                                 |
| --------------------------------------------------- | ----------------------------------- |
| `uikit/next/src/book/PhotoInFrame/PhotoInFrame.tsx` | layer, press box, corners, rounding |
| `uikit/next/src/book/PhotoInFrame/PhotoInFrame.css` | `.pk-pif-extent`, `.pk-pif-at`      |
| `uikit/next/src/book/demo/BookDemo.tsx`             | pass the photo                      |
| `e2e/kit-next-book-arrange-photo.spec.ts`           | checks 4, 5; old pins               |
| `docs/roadmap/P5/rd-book-photo-extent.md`           | item scope                          |

- Reuse: `extentOf`, `sized`, `PhotoExtent`, `ExtentCorners`, `extentPlace`, `usePhotoRatio`, `paperSrc`.
- e2e: spec checks 4 and 5 (Arrange), CR01 layer, status words during a corner drag; re-run
  `e2e/kit-next-design-crop.spec.ts`.
