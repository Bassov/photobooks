## Proposal

Roadmap: `docs/roadmap/P5/rd-design-inspector-spread.md` (scope / Done when / Browser SoT).

### Scope out

- Live-state wiring (`demo/state.ts`), the swatch's paper colour, rd-masters' edit and list (M14).
- `pages/rd-design.ts`: `layout-grids-settings` keeps `designDemo` until its owner passes `inspectorDemo`.

### Delta / Risk

- Kit only; e2e locks happy, empty and interact per the item. No page-level H/V scroll; scroll only inside `.pk-insp-body`.
