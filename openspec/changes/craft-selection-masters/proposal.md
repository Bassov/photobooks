## Proposal

Roadmap: `docs/roadmap/P5/craft-selection-masters.md` (scope / Done when / Browser SoT).

### Scope out

- Steps 9–10, `projectSession` / `session/**`; tab subscribers keep their `leftPanelTabStore` views.

### Delta / Risk

- No spec delta (`skip_specs`). Invalid combinations only: Masters tab + cover / endpaper; crop ends on a tab switch.
- e2e: Book settings from the hint keeps Masters; back on Pages no cover outline is painted. Empty Masters (nothing selected) unchanged.
