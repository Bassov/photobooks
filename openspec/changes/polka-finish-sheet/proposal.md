## Proposal

Roadmap: `docs/roadmap/P5/polka-finish-sheet.md` (scope / Done when / Browser SoT); design SoT `rd-prod-w6` §5 P39a.
UI ref `uikit#/feature/finish-sheet` FS01–FS05, FS11; `pdf-export` PE01–PE05.

### Scope out

- `Show` on check rows (P39b), PDF options opened and `Save PDF` (P40), website / publish runs (P41), the button's
  run states and hidden-run toasts (P42b).
- S8 (saved interface size): dropped per D8, the new tree has no interface size.

### Delta / Risk

- UI e2e locks: happy (the sheet over the frame with title, side, rows, three cards at rest), empty (a clean book:
  the fine rows only; an empty title reads `Untitled book`), interact (Esc / cross / scrim close, focus returns to
  Finish, Tab stays inside); no page-level scroll, only the sheet's right side scrolls (S4).
