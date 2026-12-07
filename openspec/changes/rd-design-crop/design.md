## Decisions

1. Reuse rd-book's crop (`Crop`, `Slot`'s `crop`, `clampCrop`, the `MOVING` sentence): the photo is drawn under the frame's `overflow: hidden` and kept inside what no paper shows by construction.
2. `useCrop` owns the crops and the frame in crop; its keys and the outside press run on window capture and stop there, so the selection's arrows / Esc and the table's drag never see them.
3. A wheel over the photo in crop stands in for the inspector's Zoom (Designer spec 4.5); the field is D17's.
4. UI: no new tokens or primitives; `DesignSurface`'s existing line and table tokens; `ui-review` before push.

## Touch-set & Test Plan

| File                                                          | Note            |
| ------------------------------------------------------------- | --------------- |
| `uikit/next/src/design/demo/crop.ts`                          | new             |
| `uikit/next/src/design/demo/useCrop.ts`                       | new             |
| `uikit/next/src/design/DesignSurface/CropBox.tsx`             | new             |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`       |                 |
| `uikit/next/src/design/DesignSurface/DesignSurface.css`       |                 |
| `uikit/next/src/design/demo/DesignDemo.tsx`                   | D15's, additive |
| `uikit/next/src/design/demo/state.ts`                         | D15's, additive |
| `uikit/next/src/design/scenarios/photos-in-design/10-crop.ts` | new             |
| `uikit/next/src/pages/rd-design.ts`                           |                 |
| `e2e/kit-next-design-crop.spec.ts`                            | new             |
| `e2e/kit-next-index.spec.ts`                                  | counts          |
| `e2e/kit-next-pages.spec.ts`                                  | pager           |
| `e2e/kit-next-design-text.spec.ts`                            | D16 Enter pin   |

Tests: e2e (kit demo, as other rd-design items): happy PD10 still; interact Enter / drag to the stop / arrows / wheel / Esc; empty: Enter on empty or text frames starts no crop; paint probe once.
