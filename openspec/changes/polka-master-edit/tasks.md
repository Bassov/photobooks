## Implementation

- [ ] 1. `masters/state/edit.ts`: open / close / step / picked / same-off store (+ unit test).
- [ ] 2. Hosts take a master's id: `usePaper`, `gridLayout`, `DesignHost` (`pages`, `onPaper`, ids to Grid/Guides).
- [ ] 3. `MasterEditHost`, `MasterBarHost`, `slots/MasterEdit.tsx`, `EditorScreen` wiring; Esc, Arrange, `F`.
- [ ] 4. `MasterPanel` + `masters/edit/gridValues.ts`: Name, Grid, Same on all sides, Page numbers; `#` chips.
- [ ] 5. Openers: tag `Edit master`, Section `Edit master`, row click, `New master` (name picked).
- [ ] 6. `e2e/polka-master-edit.spec.ts`: E1, E2, E3, E4, E5, E8.

## Manual test scenarios

1. `?ui=polka&testLibrary`, Design, a tag's `Edit master A`: band, bar, panel; type a column count; `Done` back.
