# rd-book-label-room

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-label-room
Status: done

## Scope

Redesign stage `rd-book`, item B21 (Designer spec rd-cover-3 3.3, 4.10.4, 5, 6 B21, 7 B21). Kit only, new tree
(`uikit/next/`). In a spread's label row of the whole book the warning stands right after the page numbers and
before the quiet count, 12 px apart; under the pointer or with the focus the quiet count steps out so `Shuffle` and
"…" get their room, by the row's CSS alone (B2 built the row as 4.10.4, so no row rebuild).

- [ ] `missing-files` gains MF07 "Spread with a missing and an empty frame" (pages 7–8 with `salt-water/09` gone,
      no toast) and MF08 "The same under the pointer, narrow cell" (pages 7–8 under the pointer); both listed in
      `pages/rd-book.ts`.
- [ ] `e2e/kit-next-book-rd-book-label-room.spec.ts`: MF07 at rest (order and 12 px gaps of 3.3, colours); under
      the pointer at 1440 buttons 167–265 with the count shown before them; MF08 at 1280 × 800 the count's box
      under the row, buttons 135–233, numbers and warning where they rest; pointer away → the count back in the
      same frame, no transition; the same by Tab; the threshold by the run's own widths; WB02 and WB05 unchanged.
      The stepping out read by paint (`elementsFromPoint`, clipped screenshot pixels).
- **Browser check:** `#/full/missing-files` MF07 and MF08 at 1440 × 900 and 1280 × 800.
