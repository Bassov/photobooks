## Proposal

Roadmap: `docs/roadmap/P5/rd-design-type-caret.md` (scope / Done when / Browser SoT).

### Scope out

- D29 (drag / double / Shift click picks, Ctrl A C X V, `Insert`), D30 (field pick), C23 (cover ground).

### Delta / Risk

- e2e: empty = no `.pk-text-pick` after Esc; happy = grounds by DOM and pixels; interact = click → caret, Shift ← →, typing over a pick.
- Grounds compared with their own words' `Range` rects (renderer font widths differ).
