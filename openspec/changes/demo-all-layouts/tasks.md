## Implementation

- [x] 1. Failing e2e `e2e/kit-next-demo-fix-all-layouts.spec.ts` in `#/demo` (All layouts sheet, Esc + focus, Shuffle/sheet Undo): 4/4 red before the fix.
- [x] 2. `useArrange` `chosen` + `choose`; `useLayouts` controlled kept (Shuffle / bar Undo tests green).
- [x] 3. `useSheet` `held`; `SpreadBar` `onAllLayouts` / `allLayoutsOn`; `EditorFrame` `beside`.
- [x] 4. BookFrame: sheet beside the table, Esc/Close focus return; SheetDemo `sheetBeside` (`kit-next-book-layouts-*`, templates, r68 ring, toggles: 27 passed).

## Manual test scenarios

1. `#/demo` → Books → Open Ruby → Arrange spread: All layouts opens the sheet, a tile changes the spread, Esc closes, focus on All layouts.
2. Shuffle, then top bar Undo: the previous layout is back; Redo takes it on.

- OK 1–2 by `e2e/kit-next-demo-fix-all-layouts.spec.ts` (4 passed) walking `#/demo` with the product's own controls; agent manual-qa does not drive the kit (harness limit), kit `uikit:qa:quick` 63 passed. ui-review: reused `LayoutsSheet`, `aria-pressed` on All layouts, Esc/Close return focus, no new tokens.
