# rd-design-r66-text

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-r66-text
Status: done

Round 66 of the redesign stage `rd-design` (Designer parity 2026-12-08, NOT PASS). Kit only, new tree (`uikit/next/`): text frames' panel and zoom (M213), the wide digit dash in Design's ranges (M215, M223), the Copied count (M216).

## Scope

- [x] M213: TX01 Typing, TX02 New text frame, TX07 Body with live parts: the panel has Text and then Frame (X, Y, W, H, Angle, Style, Order, Lock), as `07`, `07b`.
- [x] M213: TX01's field is the chips `Caption` `.` `Date` with `From photo` `Photo on page 8`; TX02's field says `Type on the page, or here`.
- [x] M213: TX01 and TX02 open at 160 % (paper 1958 wide, caret 43.22 ± 1 tall); Ctrl 0 fits again.
- [x] M215 / M223: `Pages 7–8, 1 empty frame` 138.28, `layers 3–5 of 6` 82.28, tooltip `On pages 7–8` 101.5 wide (± 0.5), the wide digit dash of M165 / M197 / M202.
- [x] M216: Copied, `3 frames` drawn 600 ink, 51 ± 1 wide.
- [x] New `e2e/kit-next-design-r66-text.spec.ts` (1440 × 900); every changed `kit-next-design-*` spec green.
- **Browser check:** `/uikit/next/#/full/text-frames?scenario=Typing`: 160 %, Text with the chips and `From photo`, then Frame; `frame-context-menu` / `Copied`: `3 frames` bold.
