## Implementation

- [x] 1. `masters/state/edit.ts`: open / close / step / picked / same-off store (+ unit test).
- [x] 2. Hosts take a master's id: `usePaper`, `gridLayout`, `DesignHost` (`pages`, `onPaper`, ids to Grid/Guides).
- [x] 3. `MasterEditHost`, `MasterBarHost`, `slots/MasterEdit.tsx`, `EditorScreen` wiring; Esc, Arrange, `F`.
- [x] 4. `MasterPanel` + `masters/edit/gridValues.ts`: Name, Grid, Same on all sides, Page numbers; `#` chips.
- [x] 5. Openers: tag `Edit master`, Section `Edit master`, row click, `New master` (name picked).
- [x] 6. `e2e/polka-master-edit.spec.ts`: E1, E2, E3, E4, E5, E8.

## Manual test scenarios

1. `?ui=polka&testLibrary`, Design, a tag's `Edit master A`: band, bar, panel; type a column count; `Done` back.
   - problem (harness entry, not reached): `pnpm agent manual-qa` waits for `editor-shell`, which the polka editor does not draw; observed missing on two runs. The same path runs in `e2e/polka-master-edit.spec.ts` E1 (tag 6–7 → `Edit master A`: band, bar, panel vs the kit), E5 (Columns typed) and E8 (`Done` back to the tag), all green on the final head.
