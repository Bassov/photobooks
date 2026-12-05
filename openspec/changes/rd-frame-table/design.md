## Decisions

1. `Table` (`frame/Table/`) is the table slot's content: `children` under the camera (`translate` + `scale`, origin 0 0) unless `camera={false}` (the whole book's line), `bars` floating over it, `status` (a sentence or null) as `StatusLine` at the top centre (`top: var(--pk-status-top, 12px)`). It provides a camera context; `ZoomItem` reads it. Window key listeners only while a camera table is mounted; keys in a field, a button or a control are left alone.
2. `useCamera(table, content, insets)`: limits and steps copied from `src/editor/camera.ts` as numbers (step 1.25, wheel `exp(−dy · ln 1.1 / 100)`, min fit × 0.25, max max(fit × 8, 4)). `fitted` is true after `fitSpread()` and refits on resize; any zoom or pan clears it. Pan is clamped per axis so the content never moves further off the table than it already is; an axis that fits does not move.
3. The stand-in sheet gets a natural size of 1200 × 450 (560 : 210), so 100 % is that size and A03's fit with insets 56 / 56 / 120 / 56 reads 86 % (R1's pin).
4. `ZoomItem` = F8 `MenuTrigger` + the foundation `ZoomButton` + `FloatingPopover` (`top end`, offset 16, the Studio's measured 05b) around a standing `Menu` 196 wide: `Menu` has no offset prop and `ui/**` is not this item's. `SpreadBar` gets a `zoom` slot and controlled view toggles (`views`, `onViews`) so the rulers tell the status line its top.
5. Status timing lives in the demo (`useStatus`): a sentence stands at once; on release it fades over 240 ms (`--t-move`) and leaves the DOM; a new one fades in over 120 ms. Reduced motion: no fade.
6. Toasts: `FrameDemo` owns a `ToastQueue` and `ToastRegion` whose `style` sets `--pk-toast-bottom` from the table's box (`innerHeight − table.bottom` + 76 on a spread, + 26 on the book); later items push through `useFrameToasts()`; a `pk-frame-toast` window event is the kit's door for checks until R2 brings a real one.
7. A14 / A15 are scenario files with a `Demo` built on `FrameDemo` props (`zoomMenuOpen`, `rulers`, `status`), leaving R2's `state.ts` alone.

## Touch-set & Test Plan

| Path                                                                      | Why                                   |
| ------------------------------------------------------------------------- | ------------------------------------- |
| `uikit/next/src/frame/Table/Table.tsx`                                    | Table, camera context                 |
| `uikit/next/src/frame/Table/Table.css`                                    | table, cursor, status place, fade     |
| `uikit/next/src/frame/Table/useCamera.ts`                                 | zoom, fit, pan                        |
| `uikit/next/src/frame/ZoomItem/ZoomItem.tsx`                              | item + menu                           |
| `uikit/next/src/frame/ZoomItem/ZoomItem.css`                              | open tint                             |
| `uikit/next/src/frame/SpreadBar/SpreadBar.tsx`                            | zoom slot, controlled views           |
| `uikit/next/src/frame/TableStandIn/TableStandIn.tsx`                      | natural size                          |
| `uikit/next/src/frame/TableStandIn/TableStandIn.css`                      | natural size                          |
| `uikit/next/src/frame/demo/FrameDemo.tsx`                                 | Table, toasts, status, scenario props |
| `uikit/next/src/frame/demo/useStatus.ts`                                  | status timing                         |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/14-zoom-menu.tsx`   | A14                                   |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/15-status-line.tsx` | A15                                   |
| `uikit/next/src/ui/StatusLine/StatusLine.tsx`                             | action leaves                         |
| `uikit/next/src/ui/StatusLine/StatusLine.css`                             | frame look                            |
| `uikit/next/src/components-page/sections/410-toast.tsx`                   | row leaves                            |
| `e2e/kit-next-feedback.spec.ts`                                           | StatusLine pins                       |
| `e2e/kit-next-frame-table.spec.ts`                                        | R7 checks                             |

Reuse: `ZoomButton`, `Menu`/`MenuItem`, `FloatingPopover`, `ToastQueue`/`ToastRegion`, `paintProbe`. Tests: e2e only (the kit has no unit layer): every R7 check line in A03, A14, A15 and the whole book; existing `kit-next-*` green.
