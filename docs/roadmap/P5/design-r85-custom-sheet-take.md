# design-r85-custom-sheet-take

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r85-custom-sheet-take
Status: done

## Scope

- [ ] Round 85 M259 (rd-book-1 parity): on `#/full/layouts-shuffle`, scenario `Layouts sheet, custom`, a layout taken from the sheet (`Hero + grid`, a template, `Contact sheet`) works as on `#/demo` (hand-off rd-book-1 4.3, 4.4): the tile pressed in the sheet, the Save line the button alone, the bar under the spread on that layout, the toast `Pages 7–8 use … The arrangement you made is gone` with `Undo` 12 px above the bar; `Undo` brings back the ten frames, the bar's `Custom` tile and the sheet's Custom line. Kit only (`uikit/next/src/book/demo/SheetDemo.tsx`, `useSheet.ts`).
- **Browser check:** `e2e/kit-next-book-custom.spec.ts` M259 block on `#/full/layouts-shuffle?scenario=Layouts sheet, custom`; the existing rd-book-1 blocks (`#/demo`) stay green.
