## Implementation

- [ ] 1. Masters context in the `EditorSelection` union + `setMastersContext` (`editorSelection.ts`).
- [ ] 2. `leftPanelTabStore` exports become views over the union (same API).
- [ ] 3. Drop redundant caller clears: `LeftPanel`, `MastersPanel`, `SpreadSections`, `MasterSection`.
- [ ] 4. Order matrix gains the Masters pick; store unit tests.
- [ ] 5. e2e `craft-selection-masters.spec.ts`: Browser check with a paint probe.

## Manual test scenarios

1. Pages: select the cover → Masters tab → click a master frame → page-number hint "Book settings" → left panel stays on Masters → Pages tab: no cover outline, inspector not on cover.
