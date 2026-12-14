## Implementation

- [x] 1. `src/uiTree.ts` (`chooseUiTree`, `loadUiTree`, `treeChunkRecovery`) + `src/uiTree.test.ts` (8ac9ef4f, ac90aa71).
- [x] 2. `holdUiScaleAtOne()` in `src/ui/uiScale.ts` + tests in `src/ui/uiScale.test.ts` (`holdUiScaleAtOne (D8)`).
- [x] 3. `src/editor/session/startProductSession.ts` + test; `src/App.tsx` calls it (`src/App.test.tsx` passes unchanged: its spies sit on the `projectSession` namespace the moved code still calls).
- [x] 4. `src/main.tsx`, `src/oldTree.ts`, `src/main.test.ts` (both trees, hold only for polka).
- [x] 5. `src/polka/mountPolka.tsx`, `PolkaApp.tsx`, `screens/*.tsx`, `NotRebuilt.tsx` + `.css`, unit tests (`mountPolka.test.tsx`, `PolkaApp.test.tsx`).
- [x] 6. `e2e/polka-ui-switch.spec.ts` S1–S10 (10 passed locally); `docs/design.md` paragraph "Seeing the new interface".

## Manual test scenarios

1. `/?ui=polka`: the stand-in sits centred on the paper ground; Tab focuses the link with the ink ring; Enter opens the present interface with `ui=old`.
2. `/` after that: the present interface (remembered `old`).

manual-qa (2026-12-14): harness blocked at the welcome `start-session` click (header intercepts; known harness issue), no walk. Covered instead by `e2e/polka-ui-switch.spec.ts`: 1 → S8 + S9 PASS; 2 → S2 PASS; clean `/` → S1 PASS (10/10).
