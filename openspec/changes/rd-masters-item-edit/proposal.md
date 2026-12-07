## Proposal

Roadmap: `docs/roadmap/P5/rd-masters-item-edit.md` (scope / Done when / Browser). UI ref: Studio `10c`, `10e`, `53`.

### Scope out

- A master's items on a spread and the frame menu of a master's text: M12–M14.
- Edits of `design/DesignSurface/**`, `design/demo/**`, `frame/**`; the old kit.

### Delta / Risk

- `TextSection` gains an optional prop; existing callers unchanged.
- Observables: handles outside the selected head (happy); a new master has no text (empty); typing shows in the row's picture, a click on `#` selects nothing (interact). No page-level scroll; pan and zoom only inside the table's camera.
