## Proposal

Roadmap: `docs/roadmap/P5/polka-spread-arrange.md` (P12; UI ref `pasteboard-workspace`, `photo-bar`).

### Scope out

- Kit `SpreadBar`, `PhotoBar`, `ZoomItem` (fail strict types; kit gap in the PR): no pager bar, no photo bar.
- Tray tiles and `choose` (P10); the pick's lines and corners (P14).

### Delta / Risk

- Happy: the pair centred at the kit's place at fit (1440 × 900, 1024 × 768); empty: a single page's other half is bare table. Interact: click picks, table lets go, ← →, Esc, Caption one step. No page-level scroll; pan only inside `.pk-table-view`.
