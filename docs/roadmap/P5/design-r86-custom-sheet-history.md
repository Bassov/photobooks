# design-r86-custom-sheet-history

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r86-custom-sheet-history
Status: done

## Scope

Round 86, Musts M260 + M261 (rd-book-1 parity p2): on `#/full/layouts-shuffle`, scenario `Layouts sheet, custom`, a
layout taken from the Layouts sheet is a step of the frame's history, as on `#/demo` (hand-off rd-book-1 4.3).

- [x] M260: after a take the bar shows the taken layout pressed and two more (`Contact sheet`: the family, none
      pressed), Shuffle on, bar 650.38 wide.
- [x] M261: the toast's Undo, the top bar's Undo and Ctrl Z each take one step back to the ten frames, the `Custom`
      row and the sheet's Custom line (`04c`), toast closed; also after a second layout took the toast away.
- [x] The M259 behaviour and `#/demo` stay; e2e `kit-next-book-custom` (M260/M261 blocks), `-layouts-bar`,
      `-layouts-sheet`, `-templates`, `-r68-sheet-ring` green.
- **Browser check:** `#/full/layouts-shuffle?scenario=Layouts sheet, custom`: take a template, `Contact sheet`,
  `Panorama`; Ctrl Z, top-bar Undo, toast Undo.
