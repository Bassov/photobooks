# demo-photo-section

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-photo-section
Status: done

## Scope

- [ ] Owner demo fix (rd-design 4.7 `PhotoSection`, 4.10 `Save as a style…`; kit only, `uikit/next/`): in `#/demo`
      Design the Photo section and frame panel controls that did nothing get a working handler: `Save as a style…`
      opens the save dialog and the saved style is listed under `Your own` and taken by the frame;
      `Review missing files` opens the missing-files review (rd-book `MissingReview`) for the frame's file, its cross
      removes the photo from the frame. `Remove from frame`, `Fill` / `Fit` and `Reset crop` already reach the page
      (demo-photo-panel); they are checked again here. Turn, flip, Straighten and Adjust are not this item's.
- [ ] `PhotoSection` owns the review popover of its `missing` state; `FramePanel` gives a missing photo the `missing`
      state and keeps the saved styles in a store of `design/demo/photoActions.ts` (Design keeps no own styles).
- **Done when:** `e2e/kit-next-demo-fix-photo-section.spec.ts` (< 250 lines), `#/demo` at 1440×900, Design with the
  hero selected: `Remove from frame` empties the painted slot; `Save as a style…` adds the named style to the Style
  list; `Fit` vs `Fill` changes the photo's drawn box; `Reset crop` returns the drawn photo to its start box;
  `Review missing files` opens the review (the inspector's missing scenario: `#/demo` holds no missing photo).
- **Browser check:** `/uikit/next/#/demo?scenario=Design`: click the hero, Fit / Fill, zoom then Reset crop, Style →
  `Save as a style…` → Save style, the list shows it; Remove from frame.
