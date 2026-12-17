## Implementation

- [ ] 1. `design/guides/guideList.ts` (+ test): the spread's guides as kit `DesignGuide`s (fractions, locked).
- [ ] 2. `design/guides/useGuides.ts` (+ test): ruler pull, move, drop on ruler, Esc, locked → ops, steps, status.
- [ ] 3. `design/guides/GuidesLayer.tsx`, `guides.css`, `slots/Guides.tsx` (+ tests): `GuideLine`s, portalled `Rulers`.
- [ ] 4. `frame/status.ts`: `Guide locked` on the status line (+ test).
- [ ] 5. `e2e/polka-design-guides.spec.ts`: G3, G4, G5, G8 against the kit.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a spread, Design, Shift R: rulers show; pull a guide from the top ruler, move it,
   drop it back on the ruler: gone; Ctrl Z three times restores in order.
