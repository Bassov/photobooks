## Decisions

1. `coverNote(cover, narrow)` with `NOTE_NARROW = 248`: only the font's note text shortens to `font`; `name` and `lost` stay.
2. `useNarrowCell` (FlatplanCell): `ResizeObserver` on the Cover cell, first read in `useLayoutEffect`; the computed (layout) width, so a scaled stage gives the same answer.
3. `useNoteTip`: the pointer is tracked on the label row against the note's x-range (the row's whole 24 px, no CSS hit-box, so the note stays unpositioned and paints under the lifted paper's shadow as before); 300 ms timer; `:focus-visible` focus opens at once; closes on leave, any press, scroll, blur and Esc (stopPropagation, focus kept).
4. Tooltip: kit `Tooltip` with `triggerRef` = the note, `placement="bottom"`, `offset={12}`, inside a controlled `TooltipTrigger` (React Aria reads the trigger's state from context; standalone crashes, Spec §8).
5. CV50's still: `CoverTipContext` (FlatplanCell) provided by `CoverDemo` from `BookAt.tip`; the first pointer move hands over. A second CV50 entry (long font name, D10.11) makes the 12 px edge checkable.

## Touch-set & Test Plan

| File                                                                | Why                     |
| ------------------------------------------------------------------- | ----------------------- |
| `uikit/next/src/cover/demo/coverNote.ts`                            | `NOTE_NARROW`, `narrow` |
| `uikit/next/src/cover/demo/coverNote.test.ts`                       | unit table              |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`                 | width, tooltip wiring   |
| `uikit/next/src/book/FlatplanCell/noteTip.ts`                       | the two hooks           |
| `uikit/next/src/book/FlatplanCell/coverTip.ts`                      | CV50 context            |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                           | `BookAt.tip` provider   |
| `uikit/next/src/cover/scenarios/cover-editor/49-cover-cell-note.ts` | CV49, CV50              |
| `e2e/kit-next-cover-rd-cover-cell-note.spec.ts`                     | C22 check line          |

- Reuse: `Tooltip`/`TooltipTrigger` as is (no new tokens), `fontLostLine`, `pixelsAt`.
- Tests: unit `coverNote.test.ts`; e2e geometry ±0.5 px, window widths, clock 250/350 ms, Tab/Esc/Enter, two paint checks.
