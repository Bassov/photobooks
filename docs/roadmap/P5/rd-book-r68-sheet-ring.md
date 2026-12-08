# rd-book-r68-sheet-ring

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-r68-sheet-ring
Status: done

## Scope

- [ ] M226 (Round 68, `rd-book` Designer parity 2026-12-08, kit only, `uikit/next/`): in the Layouts sheet the
      scrolling `.pk-lsheet-body` starts at the tiles' own top (y 117, padding 0) and clips the top line of every
      first-row tile's 1 px ring (ink 16 %, 30 % under the pointer). The ring paints on every side of every tile on
      both tabs (All layouts, My templates); the tiles keep their x/y (within 0.5 px).
- **Browser check:** new `e2e/kit-next-book-r68-sheet-ring.spec.ts` at 1440×900, both tabs: pixels of a clipped
  `locator.screenshot()` find the ring's top line on a first-row tile at rest (16 %) and under the pointer (30 %);
  tile x/y within 0.5 px of before.
