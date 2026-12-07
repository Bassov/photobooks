## Implementation

- [x] 1. The Cover and the endpapers in Design with Design's pager through them (`DesignCover.tsx`, `DesignDemo.tsx`); DV01–DV03 in `kit-next-design-cover-narrow.spec.ts`
- [x] 2. `I` closes and opens the inspector slot; window scenarios (`DesignWindow.tsx`, `InspectorDemo.tsx`); DV04, DV05, IN12, IN13
- [x] 3. Shortcuts rows of spec 4.12 (`shortcuts.ts`); pins in `kit-next-frame-shortcuts.spec.ts`, `kit-next-book-keys.spec.ts`
- [x] 4. The `design-cover-narrow` page and the scenarios; counts in `kit-next-index.spec.ts`, `kit-next-pages.spec.ts`

## Manual test scenarios

1. `/uikit/next/#/full/design-cover-narrow?scenario=The%20Cover%20in%20Design`: no inspector, switch on Design; Next twice → pages 1–2 with the inspector.
2. `/uikit/next/#/full/inspector?scenario=Hidden%20with%20I`: `I` shows and hides the inspector.
3. `/uikit/next/#/full/inspector?scenario=A%20short%20window`: the panel's sections scroll under its header.

Results (agent manual-qa cannot drive the kit; walked by Playwright in `e2e/kit-next-design-cover-narrow.spec.ts`, 9/9):

- OK 1: DV01 → DV02 → DV03 walk; no inspector paint on the Cover; switch checked on Design.
- OK 2: IN12 table 1440 ↔ 1140, bar centred on the table.
- OK 3: IN13 wheel scrolls the body 100+ px, header box unchanged.
- OK kit: `pnpm uikit:build && pnpm uikit:qa:quick` 63 passed, 0 console errors.
