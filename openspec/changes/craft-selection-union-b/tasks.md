## Implementation

- [x] 1. Crop joins the union (`editorSelection.ts` `crop` field, `setCropSelection`); `cropMode.ts` becomes a view with the same API. Evidence: `src/editor/editorSelection.test.tsx` matrix + crop cases.
- [x] 2. Inspector reads crop from the union selector and Masters tab + pick as one snapshot (6 → 4 raw subscriptions). Evidence: `src/editor/Inspector.test.tsx` crop cases.
- [x] 3. Redundant clears removed in `EndpaperRow.tsx`, `placedJump.ts`, `EditorTopBar.tsx`.
- [x] 4. e2e: crop + keyboard Book settings → no crop chip painted. Evidence: `e2e/selection-union.spec.ts`.
- [x] 5. Follow-up item `craft-selection-masters` for the Masters context.

## Manual test scenarios

1. Double-click a filled frame: crop chip shows. Focus the book title, press Enter: Inspector shows Book settings, no crop chip on the spread. Enter again: Book settings closes, no crop chip.
2. Select a frame, Inspector Crop: crop chip shows and the frame stays selected; Done: crop ends, frame still selected (Photo inspector).

manual-qa: harness problem (both): `start-session` click intercepted by the welcome header for 30 s, editor never reached. Evidence instead: 1 → `e2e/selection-union.spec.ts` "Book settings from the keyboard ends crop mode" (fails on main src, passes here); 2 → `Inspector.test.tsx` "toggles Crop / Done" + `editorSelection.test.tsx` "keeps crop mode only on its own frame".
