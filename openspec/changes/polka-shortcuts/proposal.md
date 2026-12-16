## Proposal

Roadmap: `docs/roadmap/P5/polka-shortcuts.md` (scope / Done when / Browser). UI ref rd-frame 4.6, kit `ShortcutsSheet`.

### Scope out

- No new key: rows the product cannot answer leave the sheet.
- No `uikit/` edit; no `EditorScreen.*`, `src/polka/plan/**` or keymap code edits.

### Delta / Risk

- UI: closed = nothing drawn; "…" `Shortcuts` or `?` opens the kept rows; Esc / × close, focus back on "…". No page
  scroll; any scrolling stays inside the sheet.
