## Proposal

Roadmap: `docs/roadmap/P5/rd-design-cover-narrow.md` (scope / Done when / Browser). UI ref: `uikit#/feature/design-cover-narrow`.

### Scope out

- D20, D22; `uikit/src/**`, `src/**`, `cover/**`, `EditorFrame`, `Inspector.css`; interface size (D8).

### Delta / Risk

- No page-level scroll, at 880 too; the only scrollport is the inspector's body.
- The Shortcuts sheet grows to 35 rows (spec 4.12): its pinned boxes move.
