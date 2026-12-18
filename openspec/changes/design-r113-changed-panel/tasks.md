## Implementation

- [x] 1. `panelOf` returns kind `changed` for one picked copy of a master's item (`pickedCopy`); `PanelHost` draws `ChangedPanel` for it (`panelModel.test.ts`, `PanelHost.test.tsx`).
- [x] 2. `ChangedPanel`: Text section with `Reset to master` / `Hide on this spread`, Frame with X, Y, W, H, Angle, Lock (`ChangedPanel.test.tsx`).
- [x] 3. `newMaster` turns the new master's page numbers on at the book's place in the same step (`rowActions.test.ts`).
- [x] 4. e2e M327 in `e2e/polka-master-items.spec.ts`, M330 in `e2e/polka-master-edit.spec.ts`.

## Manual test scenarios

1. Design, pages 6–7: right-click master A's text → Override on this spread; click away, click the copy → panel `Text`, `Page 7, changed from master A`, Text + Frame sections, both links; Hide on this spread → gone, Ctrl Z → back.
2. Design, whole book: New master → master C opens with `Show on this master` on, `In the outer corners, as 1, 2, 3`; Done, Ctrl Z → master C gone.

manual-qa: problem (both): expected editor-shell visible / observed missing (the smoke stops at the welcome screen; it cannot open a polka book). Covered instead by e2e, passed locally: `polka-master-items.spec.ts` M327 (scenario 1) and `polka-master-edit.spec.ts` M330 (scenario 2).
