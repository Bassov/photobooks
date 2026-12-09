## Implementation

- [x] 1. Pick model and keys in `typing.ts` / `useTyping.ts` (+ unit tests). Evidence: `typing.test.ts` (23 tests).
- [x] 2. `caretAt.ts` and the `DesignTable` `onText` path (DesignDemo, MasterSurface). Evidence: e2e TX11, TX01 clicks.
- [x] 3. `pickRows.ts`, the ground in `TextFrame` / `PaperText` / `TextFrame.css`. Evidence: e2e TX13–TX19 grounds + paint.
- [x] 4. Scenarios TX13–TX19 and `parent-spreads` nn 12. Evidence: e2e per scenario.
- [x] 5. `e2e/kit-next-design-type-caret.spec.ts` (16 tests, green).

## Manual test scenarios

1. `#/full/text-frames?scenario=Small frame, typing`: click between `Waimea,` and `9`, type `X`.
2. `#/full/text-frames?scenario=Typing`: Shift ← → one `.pk-text-pick` under the full stop; Shift → → none.
3. `#/full/text-frames?scenario=Live part picked`: grounds under the caption; `X` replaces it.

Kit-only change: agent manual-qa drives the product editor, not `/uikit/next/`. Evidence instead: OK — the three walks are
scripted in `e2e/kit-next-design-type-caret.spec.ts` (TX11 clicks, TX01 Shift ← →, TX13 `X`), green at 1440 × 900, ground
paint by pixels; OK — `pnpm uikit:qa:quick` 63 passed, 0 console errors; no page scroll introduced (no layout CSS change).
