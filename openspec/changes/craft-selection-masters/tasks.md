## Implementation

- [x] 1. Masters context in the `EditorSelection` union + `setMastersContext` (`editorSelection.ts`; `editorSelection.test.tsx` "a tab switch drops the selection and crop mode").
- [x] 2. `leftPanelTabStore` exports become views over the union (same API; `leftPanelTabStore.test.ts` unchanged and green).
- [x] 3. Drop redundant caller clears: `LeftPanel`, `MastersPanel`, `SpreadSections`, `MasterSection` (5 Masters clears + 1 cover clear → 0).
- [x] 4. Order matrix gains the Masters pick; store unit tests (`editorSelection.test.tsx`, 64 matrix orders).
- [x] 5. e2e `craft-selection-masters.spec.ts`: Browser check with a `topAt` paint probe (fails on `origin/main` at the cover-under-Masters step).

## Manual test scenarios

1. Pages: select the cover → Masters tab → click a master frame → page-number hint "Book settings" → left panel stays on Masters → Pages tab: no cover outline, inspector not on cover.
   - manual-qa: harness blocked (welcome-screen header intercepts `start-session`); evidence: `e2e/craft-selection-masters.spec.ts` passes on the branch, fails on `origin/main` at the cover-under-Masters step.
