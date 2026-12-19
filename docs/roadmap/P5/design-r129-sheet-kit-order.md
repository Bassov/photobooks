# design-r129-sheet-kit-order

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r129-sheet-kit-order
Status: done

## Scope

- [x] **Q-54** (Designer parity rd-prod-w2 p5, Owner 2026-12-19 option 2): the Polka Layouts sheet's `All` tab on a two-page spread lists its tiles in the kit's catalogue order (kit `uikit/src/book/demo/layouts.ts` `LAYOUTS`, board 04: Full bleed, One per page, Hero + two, Hero + grid, Panorama, Three across, …), the ones the spread offers in that order; a chip (`1 2 3 4+`) keeps that order for its subset. A single page keeps the kit's page order by photo count upward (kit `pageLayouts`, S14). Every caller in `src/polka` that orders the ten is listed in the PR body as fixed or left out with a reason; the old editor (`src/editor/**`) keeps its order. No `uikit/**` edits.
- **Browser check:** e2e `polka-layouts-sheet.spec.ts` Y3 at 1440 × 900 and 1024 × 768: on spread 18–19 the sheet's tile names in DOM order equal the kit's `LAYOUTS` names filtered to those shown, the first six exactly the kit's first six; unit `useSheet.test.tsx`: chip `2` on a spread reads One per page, Offset pair, Two portraits.
