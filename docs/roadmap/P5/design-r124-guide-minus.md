# design-r124-guide-minus

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r124-guide-minus
Status: done

## Scope

- [x] M343 (Designer parity rd-prod-w3 p7, Round 124): a guide held where its value is under zero (between a ruler and the page) shows its sign inside the bold live value, as the kit does: `Horizontal guide at <b>−41.1 mm</b>` (192 × 28), `Vertical guide at <b>−8.5 mm</b> on the left page` (268 × 28). `statusParts` matched only an ASCII `-` before the millimetres while Design's sentences carry U+2212 `−` (the kit's `mmText`), so the minus stood in the sentence's grey outside `<b>`. The live value now takes either minus (U+2212 and ASCII, for mm and degrees); positive values unchanged.
- Touch-set: `src/polka/editor/frame/status.ts` (`statusParts`), `src/polka/editor/frame/status.test.ts`, `e2e/polka-design-guides.spec.ts` (M343 case).
- **Browser check:** 1440 × 900 Design, rulers on: pull a guide from the top ruler to 41.1 mm above the page → the line reads `Horizontal guide at −41.1 mm`, `<b>` = `−41.1 mm`, 192 px wide; from the left ruler to 8.5 mm left of the page → `<b>−8.5 mm</b>`, 268 px.

## Done when

M343 holds in e2e at 1440 × 900 (horizontal and vertical, `<b>` starts with `−`, line width the kit's ±1); positive values unchanged (G3); unit test covers U+2212 and ASCII minus. typecheck, lint, knip, unit green; `pnpm test:e2e:changed:quiet` green.
