# rd-masters-r83-grid

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r83-grid
Status: done

## Scope

Round 83 of the redesign stage `rd-masters` (Designer parity p10, kit only, `uikit/next/`). The Spread panel's grid
of pages 7–8 is the spread's state, not the panel's: it reads one way until the user or a master change alters it,
and a master change's `Undo` gives it back (hand-off rd-design 4.7, Spec rd-masters 4.2 `Undo`).

- [ ] M257 a: `Master changed from the inspector` (B): a text picked and let go, the Grid still reads `From master`
      6 3 5 5 / 76 18 18 18, 338.19 tall (±0.5).
- [ ] M257 b: on A the Grid `Custom` Inside 21; B taken (reads `From master`), toast `Undo`: master A and Grid
      `Custom` Inside 21 again.
- [ ] M257 c: on A Columns typed 8; the left head picked and let go: Columns 8.
- [ ] New `e2e/kit-next-masters-r83-grid.spec.ts` pins a, b, c; existing masters specs stay green.
- **Browser check:** kit `#/next` `master-items` scenarios `Master changed from the inspector` (pick the kept head,
  Esc) and `The list, a row under the pointer` (B from the select, toast `Undo`; Columns 8, pick the left head, Esc).
