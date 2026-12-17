## Decisions

1. `itemsModel.ts` is pure: `resolveSpread`'s parent text items and folios, then the copies. The kit `MasterItem`
   fills a wrapper at the engine's box (fractions of the spread), so kit box = engine box.
2. The layer stands over the paper inside `pk-design-paper`; wave 3's frame boxes lie above it, so own frames win a
   plain press.
3. Ctrl / ⌘ Shift press and a press on a copy are taken in the table's capture phase; hit order copies (top first),
   then the master's items. Override is one step, `moveFrames` past 3 px under one key the second (wave 3's move
   reads own frames only).
4. The menu is the kit's `Menu` / `MenuItem` / `MenuRule` / `FloatingPopover` with `ItemMenu`'s rows: `ItemMenu` is
   held back from `kitMasters.ts`. Kit files and doors are read-only here.
5. Del on a picked copy: a window capture listener stops it before the editor keymap.
6. Sentences: kit `StatusLine` portaled into the table (`pk-table-status`), 2500 ms, as `RowHost`.

## Touch-set & Test Plan

- Files: `src/polka/editor/masters/items/{ItemsLayer.tsx,itemsModel.ts,useItemMenu.ts,changedHeader.ts,items.css}`
  (+ tests, `testing/itemsBook.ts`), `src/polka/editor/design/slots/MasterItems.tsx`, `src/polka/editor/slots/Design.tsx`
  (`headerOf`), `src/polka/editor/frame/stepWords.ts`
  (`Change on this spread`, `Hide on this spread`, `Reset to master`), `e2e/polka-master-items.spec.ts`,
  `docs/roadmap/P5/polka-master-items.md`.
- `items.css`: layout only, no colour, no new token (css-tokens gate).
- Reuse: `parentLetter`, `choose`, `say`, `undoBook`, kit `words.ts`.
- Tests: unit for model, header, menu actions; e2e I1–I3, I6, I8, I9.
