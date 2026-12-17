## Decisions

1. The open master lives in `masters/state/edit.ts`, not `state/view.ts`: the view stays, so `Done`, Esc and Arrange
   return to the opener by clearing it. `EditorScreen` renders `slots/MasterEdit.tsx` (no tray, no sheet) then.
2. `MasterEditHost` = wave 3's `DesignHost` on the parent id: `band` kit `EditBand`, `bar` `MasterBarHost` (kit
   `MasterBar`, pager in row order), `panelRest` `MasterPanel` (kit `MasterInspector`), `onPaper` the `#` chips at
   the parent's `pageNumbers` rects. `F`: a tool-store listener turns `frame` back to `select`. Esc (capture):
   typing or a selection first, else leave.
3. Grid: `masters/edit/gridValues.ts` builds P24a's `SpreadGridPanel` for the master, so the shared
   `valueOp`/`sameOp` send `setSpreadGrid` on the parent id (as the old `MasterSection`). Out of range: nothing.
   `Same on all sides` reads equal margins; off is held per master.
4. Page numbers: `setParentPageNumbers(id, on ? bookPageNumberPosition(book) : null)`.
5. Openers: tag `Edit master A`, Section `Edit master`, row click; `New master` opens with its name picked.
6. UI: kit `EditBand`, `MasterBar`, `MasterInspector` as they are; `edit.css` copies the kit's chip rule with kit
   tokens (`--ink`, `--surface`, `--font-mono`); no new tokens. No spec delta.

## Touch-set & Test Plan

New: `src/polka/editor/slots/MasterEdit.tsx`, `src/polka/editor/masters/edit/{MasterEditHost,MasterBarHost,
MasterPanel}.tsx`, `masters/edit/{gridValues.ts,edit.css}`, `masters/state/edit.ts` (+ tests),
`e2e/polka-master-edit.spec.ts`. Edits (none under a Hard-no glob: `design/slots`, `design/grid`, `paper` are not
`design/{panel,guides,menu}`): `EditorScreen.tsx`, `design/DesignHost.tsx`, `design/slots/{Grid,Guides}.tsx`,
`design/grid/gridValues.ts`, `paper/usePaper.ts`, `masters/{TagHost,SectionHost,RowHost}.tsx`. Unit: store, grid
ops, chips. e2e: E1 (rects vs kit "Master A"), E2–E5, E8.
