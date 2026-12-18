## Decisions

1. **Panel kind `changed`.** `panelOf` asks `pickedCopy` (the one pick, found in `spread.parentOverrides.frames`) before the editor's `inspectorView`, which reads own frames only and fell back to `Spread`. The header is `frameHeader` (`Text`); `changedHeaderOf` keeps writing its second line.
2. **Prod composition, not the kit's `ChangedPanel`.** The kit part renders its own `Inspector` and is held back from the Masters door (its imports reach `design/Inspector`); `masters/items/ChangedPanel.tsx` composes wave 3's `TextPanel` (ops already reach copies through `updateFrame`), portals the two links into its section body as the kit does, and builds Frame from kit `Section` / `NumberField` / `Switch` with X, Y, W, H, Angle, Lock only. `changed.css` copies the kit rule that drops the `From photo` row.
3. **Links reuse the item menu's actions** (`backToMaster` → `resetItem` / `hideItem`): same op, toast, step.
4. **New master's numbers:** `newMaster` dispatches `addParent` with its id, then `setParentPageNumbers` at `bookPageNumberPosition`, both under one history key (label `New master`). No core op change.

## Touch-set & Test Plan

- Files: `src/polka/editor/design/panelModel.ts`, `PanelHost.tsx`, `panel/frameValues.ts`, `panel/usePicked.ts`, `src/polka/editor/masters/items/ChangedPanel.tsx`, `changed.css`, `useItemMenu.ts`, `src/polka/editor/masters/rowActions.ts`; tests beside them; `e2e/polka-master-items.spec.ts`, `e2e/polka-master-edit.spec.ts`.
- Reuse: kit `Section`, `NumberField`, `Switch`, `Link`, `.pk-insp-links`, `.pk-insp-g2` / `.pk-insp-xy` (docs/design.md primitives); `TextPanel`; `frameFields` / `rectWithMm` / `angleOf`.
- Tests: unit `panelModel.test.ts`, `PanelHost.test.tsx`, `ChangedPanel.test.tsx`, `rowActions.test.ts`; e2e M327 (empty: copy let go → Spread; title, sub, sections 267 / 185 ±1 px, both links hit-tested, Hide + Ctrl Z) and M330 (switch on, note, chips, one Ctrl Z). No new scrollport.
