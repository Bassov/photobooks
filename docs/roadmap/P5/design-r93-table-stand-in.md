# design-r93-table-stand-in

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r93-table-stand-in
Status: done

## Scope

- [x] Round 93 M278 = switch-accept hand-off C3: 68 kit scenarios still draw the first stage's stand-in table
      (`uikit/src/frame/TableStandIn`): the line `The whole book: stage rd-book` (59: `editor-chrome-toolbar` 8,
      `editor-shell-filmstrip` 10, all 41 of Finish's four pages) or a blank sheet (9). The table shows the real
      thing the view names, as mock-ups `02b`–`02d`, `03b`, `05b`, `06b`, `13`–`13g`, `30`, `31` draw it: whole
      book = `spread-list-panel` / `Book`; spread = `pasteboard-workspace` / `Spread`; Design = the Design place at
      rest; cover = `cover-editor` / `Cover`. The stages' components are imported, not copied or edited.
      `TableStandIn` and its line leave the kit (FrameDemo, TrayFrameDemo, Finish demos through FrameDemo,
      BookDemo, FolderAccessDemo, TrayRemoveDemo, MakingDemo).
- **Done when:** e2e walks all scenarios of `editor-chrome-toolbar`, `editor-shell-filmstrip` and the four Finish
  pages: 0 contain `stage rd-book`, 0 have an empty table (paint: the table holds photo colour, not only the
  neutral sheet); `git grep TableStandIn uikit/src` is empty.
- **Browser check:** `/uikit/#/full/editor-chrome-toolbar?scenario=Design`, `…/editor-shell-filmstrip?scenario=On the cover`,
  `…/finish-sheet?scenario=At rest`: the real spread, cover and whole book on the table.
- Kit only (phase K): no product `src/**`, no registries, `uikit/src/ui/**`, `styles/**`; no edits to book/, cover/,
  design/ components.

## Done

`uikit/src/frame/demo/viewTable.tsx` draws the whole book, the spread, Design at rest or the cover from the stages'
components; `TableStandIn` is deleted. `e2e/kit-next-frame-real-table.spec.ts` walks the 68 scenarios (DOM + paint).
