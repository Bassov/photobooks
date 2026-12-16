## Proposal

Roadmap: `docs/roadmap/P5/polka-shortcuts.md` (scope / Done when / Browser). UI ref rd-frame 4.6, kit `ShortcutsSheet`.

### Scope out

- No new key: rows the product cannot answer leave the sheet (Shuffle `S`, Inspector `I`, Design's frame keys).
- No `uikit/` edit (the sheet already takes `rows`); no `EditorScreen.*`, `src/polka/plan/**`, keymap code edits.

### Delta / Risk

- UI: empty = the sheet closed (row on, nothing drawn); happy = "…" `Shortcuts` or `?` opens the kept rows;
  interact = Esc / × close and the focus is back on "…". e2e locks rect, groups, Mac caps.
- The door gains `frame/ShortcutsSheet/*` (it imports `react-aria`, already reached via `ui/ToastRegion`).
