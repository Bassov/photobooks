## Decisions

1. `FinishButton({ state, pct, tip, onPress })` wraps `ui/Button form="main"` (`--yellow` and its states), `Spinner`, `Icon tri` and `Tooltip` (`placement="bottom end"`, offset 12); sizes from the Designer spec, colours from the kit tokens, no new token.
2. `TopBar` gets `finish?: FinishProps`; making the book forces `off`. `FrameDemo` forwards `finish` and takes an optional `toasts` queue (the frame's R7 region).
3. `finish/demo/hidden.ts` is pure: the button's props from the PDF card, a hidden Publish run and the sheet's state; FS07–FS10 starts (`publishRun` an extra field, `state.ts` unchanged).
4. `FinishToasts extends ToastQueue`: `addFor(content, ms)` closes an action toast after `ms`; its clock stops in `pause()`, goes on in `resume()`.

## Touch-set & Test Plan

| File                                                                      | Why                        |
| ------------------------------------------------------------------------- | -------------------------- |
| `uikit/next/src/frame/FinishButton/FinishButton.tsx`                      | new                        |
| `uikit/next/src/frame/FinishButton/FinishButton.css`                      | new                        |
| `uikit/next/src/frame/FinishButton/finishToasts.ts`                       | new                        |
| `uikit/next/src/frame/TopBar/TopBar.tsx`                                  | `finish` prop              |
| `uikit/next/src/frame/demo/FrameDemo.tsx`                                 | forward `finish`, `toasts` |
| `uikit/next/src/finish/demo/hidden.ts`                                    | new                        |
| `uikit/next/src/finish/demo/FinishDemo.tsx`                               | wire button, runs, toasts  |
| `uikit/next/src/finish/scenarios/finish-sheet/07-hidden.tsx`              | FS07                       |
| `uikit/next/src/finish/scenarios/finish-sheet/08-hidden-two-runs.tsx`     | FS08                       |
| `uikit/next/src/finish/scenarios/finish-sheet/09-done-while-hidden.tsx`   | FS09                       |
| `uikit/next/src/finish/scenarios/finish-sheet/10-failed-while-hidden.tsx` | FS10                       |
| `e2e/kit-next-finish-button.spec.ts`                                      | new                        |

- e2e: rest (`Finish` 69 × 34), run, warn, hover tooltip, press and `Show` opening the sheet, toasts under `page.clock`, paint of the triangle and the percent. `ui-review` before push.
