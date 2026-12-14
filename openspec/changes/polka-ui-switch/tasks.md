## Implementation

- [ ] 1. `src/uiTree.ts` (`chooseUiTree`, `loadUiTree`) + `src/uiTree.test.ts`.
- [ ] 2. `holdUiScaleAtOne()` in `src/ui/uiScale.ts` + tests in `src/ui/uiScale.test.ts`.
- [ ] 3. `src/editor/session/startProductSession.ts` + test; `src/App.tsx` calls it (`src/App.test.tsx` follows).
- [ ] 4. `src/main.tsx`, `src/oldTree.ts`, `src/main.test.ts` (both trees, hold only for polka).
- [ ] 5. `src/polka/mountPolka.tsx`, `PolkaApp.tsx`, `screens/*.tsx`, `NotRebuilt.tsx` + `.css`, unit tests.
- [ ] 6. `e2e/polka-ui-switch.spec.ts` S1–S10; `docs/design.md` paragraph.

## Manual test scenarios

1. `/?ui=polka`: the stand-in sits centred on the paper ground; Tab focuses the link with the ink ring; Enter opens the present interface with `ui=old`.
2. `/` after that: the present interface (remembered `old`).
