## Decisions

1. `PhotoSection` stays usable alone (Inspector demo): `fit` / `zoom` are controlled when given, else its own state; `onFit`, `onZoom`, `onResetCrop` report changes.
2. Zoom and `Reset crop` go through Design's existing crop (`useCrop`'s `crops` / `move`, `clampCrop`, `NO_CROP`): the page and the crop mode (D20) read one value.
3. Fill / Fit and captions live in `DesignDemo` as one `PhotoLooks` state (`demo/state.ts`), handed to `FramePanel` and `DesignSurface`; `Slot` gains `fit?: "cover" | "contain"` (default `cover`, `data-fit` when contain).
4. `Remove from frame` = `withPhoto(frames, id, undefined)` (frame turns `empty`), pushed as one history step whose Undo puts the photo back.
5. Captions on the Design paper reuse `SpreadPaper`'s `.pk-caption` place (under the frame's left edge + 0.65cqw): no new CSS or tokens.

## Touch-set & Test Plan

| File                                                    | Why                                                        |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `uikit/next/src/design/Inspector/PhotoSection.tsx`      | controlled Fill / Fit, Zoom, Reset crop                    |
| `uikit/next/src/design/demo/FramePanel.tsx`             | wires crop, looks, remove                                  |
| `uikit/next/src/design/demo/state.ts`                   | `PhotoFit`, `PhotoLooks`, `NO_LOOKS`, `withPhoto`          |
| `uikit/next/src/design/demo/DesignDemo.tsx`             | looks state, FramePanel / DesignSurface props, remove step |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx` | Fit on `Slot`, captions on the paper                       |
| `uikit/next/src/book/SpreadPaper/SpreadPaper.tsx`       | `Slot` `fit`                                               |
| `e2e/kit-next-demo-fix-photo-panel.spec.ts`             | the Done-when checks, painted (screenshots, `pixelsAt`)    |

- Tests: e2e only (kit demo; `uikit/` has no unit lane for these components).
