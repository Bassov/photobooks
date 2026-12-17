## Implementation

- [x] 1. `src/polka/editor/design/cover/coverInDesign.ts`: `useDesignPager` over P36b's walk + unit tests (`coverInDesign.test.ts`).
- [x] 2. `DesignBar.tsx` takes its pager from `useDesignPager`; `Design.test.tsx` ends updated.
- [x] 3. `e2e/polka-design-cover.spec.ts`: N1 (Cover, Endpaper vs kit, paint), N2 (on to a spread, back), N3 (`I` on the Cover).

## Manual test scenarios

1. `?ui=polka&testLibrary`, open the Cover, switch to Design: the Cover screen, its bar, the full tray, no inspector; Next → Front endpaper; Next → pages 1 in Design with the Spread panel; Previous → Front endpaper.
2. On the Cover in Design press `I`: nothing changes; go on to a spread: the panel is there.

manual-qa (2026-12-17): problem (tool) 1, 2 — the driver is blocked at the welcome screen (`start-session` click intercepted by its header), before the Cover. Covered instead by `e2e/polka-design-cover.spec.ts` N1, N2 (scenario 1) and N3 (scenario 2), 4/4 passed locally; `test:e2e:changed:quiet` 5 passed. ui-review: no new UI, tokens or primitives; kit parity held by N1/N2 geometry ≤ 0.5 px and paint.
