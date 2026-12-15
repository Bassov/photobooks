## Decisions

1. The bar is screen chrome: portalled into the table (beside `SpreadBar`, not under the camera's transform), so it
   keeps its 36 px at any zoom. Its place is `placePhotoBar(levelBox(frame, paper, rotation), table, bar, spreadBar)`,
   re-measured after every render (camera, book) and on resize.
2. Zoom 100–400 ↔ `crop.zoom` 1–4 via `setCrop` (clamped by `clampCrop`); a drag coalesces into one `Crop` step.
3. Rotate is `turnedCrop` (the quarter turn of `photoRotate.ts`) dispatched with a fresh key and the name
   `Rotate photo` (today's cover word), so two turns are two steps. Remove is `unplace` (`Remove photo`), then the
   photo is let go.
4. `on`: `caption` is SpreadHost's caption flag; `replace` is `state/replace` aimed at this frame. Picking another
   photo or letting go ends both (`usePick` already does).
5. e2e seam `spread/testing/spreadTestApi.ts` (`window.__polkaSpread.choose`), loaded by `SpreadHost` under the
   `VITE_TEST_FIXTURES` literal like `frameTestApi`: the tray's tile click until P10.

6. Look: the kit `PhotoBar` unchanged, no new tokens (its 36 px, ink and on-ink are the kit's); measuring is a few
   rects, only while a photo is picked. Skill `ui-review` on the empty, happy and interact states.

## Touch-set & Test Plan

- Files:

| Path                                                    |
| ------------------------------------------------------- |
| `src/polka/editor/spread/PhotoBarHost.tsx`              |
| `src/polka/editor/spread/PhotoBarHost.test.tsx`         |
| `src/polka/editor/spread/SpreadHost.tsx`                |
| `src/polka/editor/spread/photoActions.ts`               |
| `src/polka/editor/spread/photoActions.test.ts`          |
| `src/polka/editor/spread/testing/spreadTestApi.ts`      |
| `src/polka/editor/spread/testing/spreadTestApi.test.ts` |
| `e2e/polka-photo-bar.spec.ts`                           |

- Reuse: kit `PhotoBar`, `placePhotoBar`, `levelBox`; `turnedCrop`, `clampCrop`; `state/replace`; `CaptionHost`.
- Tests: unit for `photoActions` (zoom, rotate, remove: one step, name) and `PhotoBarHost` (buttons → actions,
  `on` states, place); e2e at 1440 × 900 and 1024 × 768 for A3–A5 with rects / `elementsFromPoint`.
