# rd-design-small-card

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-small-card
Status: done

## Scope

D25 of the redesign stage `rd-design` (spec `rd-masters-1` §3.4, §6, §7; card type of `rd-design-1` §3.3). Kit only,
new tree (`uikit/next/`); old kit `uikit/src/**` and prod untouched.

- [ ] New card `uikit/next/src/components-page/sections/152-small-frame.tsx` + `.css`: id `small-frame`, group
      Foundations, row `Small frame`, span 12, after `Turn cursor`, note `Which handles a selected frame shows, by its
size on the screen. Under 48 px a side is short`.
- [ ] Four figures of Studio board `53` row 1 with their captions, 18 px apart in a wrapping row, stages 230 tall as
      the `Turn cursor` card: 300 (48 × 48 three times, eight handles, measures), 330 (on the line / outside, 6.5),
      400 (six frames at real size on `#eef0ec` with the real `Handles`), 300 (the 9.43 px frame's hits and turn place,
      `TurnCursor` image 0).
- [ ] Figure 3's six frames show 8, 8, 4, 4, 4, 4 handles, `data-handles` line, line, sides, sides, corners, corners.
- **Browser check:** `e2e/kit-next-design-small-card.spec.ts` (card line, widths ±0.5 px, stages 230 tall, handle
  counts and modes, a clipped-screenshot paint check of figure 3's handles on `#eef0ec`);
  `e2e/kit-next-foundations.spec.ts` lists `small-frame` after `turn-cursor`.
