# demo-design-menu-spread

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-design-menu-spread
Status: done

## Scope

- [ ] Owner demo fix (rd-design 4.4 "every row acts"; kit only, `uikit/next/`): in `#/demo` Design the frame menu's
      `Remove photo` (the frame left empty, one Undo step, as `Remove from frame`), `Fit photo to frame` (the photo
      shown whole, as the Photo section's `Fit`) and `Crop` (the frame in crop, as its double click) act.
- [ ] Design's Spread panel (Master, Grid, Background; rd-design 4.7) is kept per spread in `DesignDemo`, not only in
      the panel: the chosen background paints the paper (`--page`); leaving Design writes each changed spread's master
      into the book's `masters` (Arrange, the whole book, Preview and the site draw it) and the panel into
      `OpenBook.panels`, so Design opens the spread with it again. The background on Arrange's paper needs `book/**`
      (another lane) and is left out.
- **Done when:** `e2e/kit-next-demo-fix-design-menu-spread.spec.ts` in `#/demo` Design at 1440×900: each of the three
  menu rows changes the hero as shown (slot empty, painted pixels and `Fit`, the crop box); Background Charcoal
  (painted margin pixel) and Master None (no master item) are still shown after Arrange and back, and Arrange's paper
  draws no master item, then master A's again.
- **Browser check:** `/uikit/next/#/demo?scenario=Design`: right click the hero, press each of the three rows; with
  nothing selected pick Background Charcoal and Master None, go to Arrange and back.
