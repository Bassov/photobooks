## Proposal

Roadmap: `docs/roadmap/P5/polka-cover-pager.md` (scope / Done when / Browser). SoT: Designer Spec rd-prod-w5 §7 P36b (Q1–Q3), §11; UI ref `uikit#/feature/endpapers`, `cover-editor`.

### Scope out

- The whole book's endpaper cells opening the screen (`plan/PlanHost.tsx`, N4) and un-fixme of `e2e/polka-endpapers.spec.ts`: not in this item's lane.
- Design mode's spread pager (`design/DesignBar.tsx`, off limits): it keeps turning spreads only.

### Delta / Risk

- Previous on page 1 is no longer off (the Cover or the front endpaper comes before); Next on the last spread is off only with endpapers off. E2e locks the walk by keys and by the arrows (happy), the walk with endpapers off (empty), and Esc from each screen (interact).
- Cover and Endpaper screens gain window keys (← → Esc): they give way to a picked photo, a field, a carry, Replace and modifiers.
