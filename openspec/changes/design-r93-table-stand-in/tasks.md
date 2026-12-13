## Implementation

- [x] 1. `frame/demo/viewTable.tsx`: whole book, spread, Design at rest and cover from the stages' components.
- [x] 2. `FrameDemo` and `TrayFrameDemo` draw `viewTable` (Finish pages through FrameDemo); `On the cover` shows the cover.
- [x] 3. Book demos' fallbacks (`BookDemo`, `FolderAccessDemo`, `TrayRemoveDemo`, `MakingDemo`) use `viewTable`; `TableStandIn` deleted.
- [x] 4. e2e: `kit-next-frame-real-table.spec.ts` walks the 68 scenarios (DOM + paint); stand-in pins moved in
      `kit-next-frame-table`, `kit-next-frame-shell`, `kit-next-book-paper`.

## Manual test scenarios

1. `#/full/editor-chrome-toolbar?scenario=Whole book`: the flatplan on the table; click a spread opens it.
2. `…?scenario=Design`: pages 7–8 in Design at 86 %, grid and guides; Ctrl + wheel zooms.
3. `#/full/editor-shell-filmstrip?scenario=On the cover`: the cover set on the table; Whole book shows the flatplan.
4. `#/full/finish-sheet?scenario=Hidden`: the whole book on the table, no stand-in line.
