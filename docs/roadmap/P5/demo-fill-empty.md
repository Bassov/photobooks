# demo-fill-empty

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-fill-empty
Status: done

## Scope

- [ ] Owner demo fix (kit only, `uikit/next/`): in `#/demo` the tray's `Fill empty frames` acts on Whole book, Spread
      and New book: it fills the shown spread's (Spread) or the book's (Whole book, New book) empty photo frames from
      unplaced tray photos with Design's fill logic (`design/demo/useFill.ts`, shared, not copied); the filled photos
      leave the unplaced count; with no empty frames or no unplaced photos the button is disabled instead of doing
      nothing.
- **Done when:** `e2e/kit-next-demo-fix-fill-empty.spec.ts` at 1440×900: on Spread and on Whole book, with at least one
  empty frame, pressing `Fill empty frames` puts a photo in each empty frame (the frame's centre pixels are no longer
  the empty-frame fill) and the tray's unplaced count drops by the number filled; a unit test covers any new fill
  logic.
- **Browser check:** `/uikit/next/#/demo`: on Whole book and on Spread empty a frame, press `Fill empty frames` in the
  tray.
