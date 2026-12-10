# demo-all-layouts

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-all-layouts
Status: done

## Scope

- [ ] In the new kit's `#/demo`, Arrange's spread bar `All layouts` opens the Layouts sheet beside the table (pressed while open); picking a layout in the sheet changes the spread; Esc or Close closes it and focus returns to `All layouts`.
- [ ] Undo (top bar, Ctrl Z) after a layout change (Shuffle, a layout of the bar, a layout or `Contact sheet` of the sheet) brings the previous layout back; Redo takes it on again.
- [ ] Every place the spread bar renders in `#/demo` is pressed; the feature page `layouts-shuffle` keeps its sheet and checks.
- **Browser check:** `#/demo` at 1440×900, Books → Open Ruby → Arrange spread: All layouts → the sheet is on top (`elementFromPoint`), a different tile changes the spread's frames, Esc closes and focus is on All layouts; Shuffle → Undo and sheet layout → Undo restore the previous frame boxes.

## Done when

- e2e `e2e/kit-next-demo-fix-all-layouts.spec.ts` (one file, < 250 lines) passes the browser check above; `e2e/kit-next-book-layouts-*.spec.ts` and `kit-next-book-templates.spec.ts` still pass.
