## Decisions

1. The master being edited lives in `masters/state/edit.ts` (`{ parentId, picked }`), not in `state/view.ts`: the
   view is left as it was, so `Done`, Esc and Arrange return to the opener by clearing the store. `EditorScreen`
   renders `slots/MasterEdit.tsx` (Design frame, no tray, no sheet) while it is set.
2. `MasterEditHost` = wave 3's `DesignHost` on the parent id with `band` = kit `EditBand`, `bar` = `MasterBarHost`
   (kit `MasterBar`, pager over `rowMasters` order), `panelRest` = `MasterPanel` (kit `MasterInspector`), `onPaper` =
   the `#` chips at the parent's `pageNumbers` rects. `F` picks nothing: a tool-store listener turns `frame` back to
   `select` while a master is open. Esc (capture): typing or a selection first, else leave.
3. Grid: `masters/edit/gridValues.ts` builds P24a's `SpreadGridPanel` for the master (letter set, so `writeOp`
   sends `setSpreadGrid` on the parent id, as the old `MasterSection` does); `valueOp`/`sameOp` are the shared
   helper. Out-of-range numbers (`clampGridValue` differs) send nothing. `Same on all sides` reads the four margins
   equal; off is held per master for the session.
4. Page numbers: `setParentPageNumbers(id, on ? bookPageNumberPosition(book) : null)`. `Change in Book settings`
   is drawn off until the size popover context is wired in the product (no `SizePopoverContext` in `src/polka`).
5. Openers: tag `Edit master A`, Section `Edit master`, a master's click in the row; `New master` opens the new
   master with its name picked.

## Touch-set & Test Plan

New: `src/polka/editor/slots/MasterEdit.tsx`, `src/polka/editor/masters/edit/MasterEditHost.tsx`,
`MasterBarHost.tsx`, `MasterPanel.tsx`, `gridValues.ts`, `edit.css`, `src/polka/editor/masters/state/edit.ts` (+
unit tests), `e2e/polka-master-edit.spec.ts`. Edits: `EditorScreen.tsx`, `design/DesignHost.tsx`,
`design/slots/{Grid,Guides}.tsx`, `design/grid/gridValues.ts`, `paper/usePaper.ts`,
`masters/{TagHost,SectionHost,RowHost}.tsx`. Unit: store transitions, grid ops (range, same), chip places. e2e:
E1 (rects vs kit `parent-spreads` "Master A"), E2, E3, E4, E5, E8.
