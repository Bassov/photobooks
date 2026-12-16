## Proposal

Roadmap: `docs/roadmap/P5/polka-design-tray.md` (Spec `rd-prod-w3` §11 P28a; UI ref kit `photos-in-design`).

### Scope out

- Edits to `TrayHost`, `state/*`, `layouts/**`, kit doors, `uikit/**`.
- `Place photo…` rows of the menu (P26) and Photo panel (P28b).
- Deviation: Fill fills the book (unedited `TrayHost`, as the kit's Design); spread-only fill, `Hide photos` and
  the placed tile's tooltip need `TrayHost` props: PR-body gaps.

### Delta / Risk

- The kit `TrayLine` is not reachable through a door: the product draws its markup.
- e2e: one line (empty), tray shown and carry (happy), jump, ⇧], Fill off (interact); no page scroll.
