## Decisions

1. `Table` puts `children` under the camera (or not, for the whole book's line), floats `bars` and the status line over it, and provides a camera context that `ZoomItem` reads.
2. `useCamera` copies the product's numbers from `src/editor/camera.ts` (step 1.25, wheel ln 1.1 / 100, min fit × 0.25, max fit × 8).
3. The stand-in sheet is 1200 × 450 at 100 %, so A03's fit reads 86 % (R1's pin).
4. `ZoomItem`: `MenuTrigger` + `ZoomButton` + `FloatingPopover` (`top end`, offset 16) around a standing `Menu`; `ui/**` stays untouched.
5. Status timing lives in the demo (`useStatus`), not in `StatusLine`.
6. A14 / A15 are scenario `Demo`s on `FrameDemo` props; R2's `state.ts` stays untouched.
7. Tokens: `--surface`, `--hair`, `--shadow-contact`, `--ink-2`, `--r-sm` (status line); `--tint-on` (open item); `--t-state`, `--t-move` (fades).

## Touch-set & Test Plan

| Path                                                                      | Why                 |
| ------------------------------------------------------------------------- | ------------------- |
| `uikit/next/src/frame/Table/Table.tsx`                                    | table               |
| `uikit/next/src/frame/Table/Table.css`                                    | table               |
| `uikit/next/src/frame/Table/useCamera.ts`                                 | camera              |
| `uikit/next/src/frame/ZoomItem/ZoomItem.tsx`                              | zoom item           |
| `uikit/next/src/frame/ZoomItem/ZoomItem.css`                              | zoom item           |
| `uikit/next/src/frame/SpreadBar/SpreadBar.tsx`                            | zoom slot, views    |
| `uikit/next/src/frame/TableStandIn/TableStandIn.tsx`                      | size                |
| `uikit/next/src/frame/TableStandIn/TableStandIn.css`                      | size                |
| `uikit/next/src/frame/demo/FrameDemo.tsx`                                 | wiring              |
| `uikit/next/src/frame/demo/toasts.ts`                                     | toast queue, bottom |
| `uikit/next/src/frame/EditorFrame/EditorFrame.tsx`                        | table ref           |
| `e2e/kit-next-frame-shell.spec.ts`                                        | scenario count pins |
| `uikit/next/src/frame/demo/useStatus.ts`                                  | status timing       |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/14-zoom-menu.tsx`   | A14                 |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/15-status-line.tsx` | A15                 |
| `uikit/next/src/ui/StatusLine/StatusLine.tsx`                             | edit                |
| `uikit/next/src/ui/StatusLine/StatusLine.css`                             | edit                |
| `uikit/next/src/components-page/sections/410-toast.tsx`                   | card row            |
| `e2e/kit-next-feedback.spec.ts`                                           | pins                |
| `e2e/kit-next-frame-table.spec.ts`                                        | R7 checks           |

Tests: e2e only (no unit layer in the kit): empty, happy, interact for every R7 check line; `ui-review` before push.
