## Decisions

1. `panned`, `wheelZoom` beside `clampCrop` in `PhotoInFrame.tsx` (spec 3.2 steps 1–7); `straightenScale` (the `k`
   of 3.1) in `SpreadPaper.tsx`.
2. `photoUnder(x, y)` reads the drawn `.pk-slot img` at the press (ratio from its natural size, focus from its
   computed `object-position`): neither ring nor crop box holds the photo, and the drawn image is what the user
   moves. `contain` or none: `null` (room-only).
3. Design's `dragged` takes `photo` and returns `panned`; `wheeled` uses `wheelZoom`. Arrange's ring gets a
   non-passive wheel (not `missing`, not Ctrl/⌘) → `onZoom(wheelZoom(…))`.
4. The bar's double click is read on the bar root (`closest('.pk-pbar-zoom')`): no wrapper, no CSS.
5. No new tokens or primitives; `ui-review` on the kit demo.

## Touch-set & Test Plan

| path                                                    | why                                       |
| ------------------------------------------------------- | ----------------------------------------- |
| `uikit/next/src/book/SpreadPaper/SpreadPaper.tsx`       | `Crop` fields, drawing, `straightenScale` |
| `uikit/next/src/book/PhotoInFrame/PhotoInFrame.tsx`     | `clampCrop`, `panned`, `wheelZoom`, wheel |
| `uikit/next/src/book/PhotoInFrame/PhotoInFrame.test.ts` | unit: spec 4 B1 numbers                   |
| `uikit/next/src/design/demo/crop.ts`                    | `dragged`, `wheeled`                      |
| `uikit/next/src/design/DesignSurface/CropBox.tsx`       | photo read at the press                   |
| `uikit/next/src/frame/PhotoBar/PhotoBar.tsx`            | double click on Zoom                      |
| `e2e/kit-next-demo-fix-photo-move.spec.ts`              | paint checks, Arrange + Design            |

- Tests: unit numbers of spec 4 B1; e2e happy pan (corners keep the photo), inert axis, wheel, double click.
