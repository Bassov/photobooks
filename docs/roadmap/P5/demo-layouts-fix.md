# demo-layouts-fix

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-layouts-fix
Status: done

## Scope

- [ ] Two layout faults of the new kit's `#/demo` (Owner review 2026-12-10, Addendum 2 items 1 and 3). (1) The Layouts sheet's `Contact sheet` (place `Spread`, `All layouts`) blanks the demo with React #185: `useSheet` makes a new layout each render, so the spread's book and the walk's `keepBook` effect run every render. The contact layout is kept per grid; with the sheet held by Arrange the steppers' `Fewer` / `More` keep the new grid as one step of Undo and Undo brings the steppers back; the spread's photos fill the grid in order. (2) A layout's frames stay clear of the spread's text frames (`clearOf` in `book/demo/layouts.ts`): a frame under a text frame is cut to its biggest part beside it, a 5 mm gutter away (`Three and one` on pages 7–8 starts its photo under the title, as `Hero + grid` leaves it clear; `Contact sheet` keeps its equal grid inside the margins, rd-book 4.6), for every layout: the bar, Shuffle, the sheet, the sheet beside the table and Design's layout keys. Unit test: `uikit/next/src/book/demo/layouts.test.ts`.
- **Browser check:** `e2e/kit-next-demo-fix-layouts.spec.ts` at 1440×900, `#/demo?scenario=Spread`: `Contact sheet` 3 × 2 draws 6 frames with no page or console error, `Fewer` / `More` count 4, 6, 9, Undo walks back to 6, 4, 6 and the layout before; `Three and one`: no photo frame's rect meets the title's, and `elementsFromPoint` at the title's middle and corners hits no photo.
