# rd-masters-r84-grid-source

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r84-grid-source
Status: done

## Scope

Round 84 of the redesign stage `rd-masters` (Designer parity p11, kit only, `uikit/next/`). The Spread panel's Grid
source on pages 7–8: `Custom` on a master takes that master's numbers and its `Same on all sides`; `None` starts
from the book's numbers with the switch on, as rd-design's spread with no master does (hand-off rd-design 4.7).

- [ ] M258 a: B taken, `Custom` reads 76 18 18 18 with the switch off; Bottom 20 gives 76 20 18 18, one dot.
- [ ] M258 b: from A's `Custom` Inside 21, `None` reads 6 4 5 5 / 18 18 18 18, the switch on, the Grid 374.19 tall
      (±0.5); Bottom 20 gives 20 20 20 20.
- [ ] M258 c: `Reset to master` then `None`, or B then `None`: Inside 21 does not come back (18 18 18 18).
- [ ] M257 kept: A `Custom` Inside 21, B taken, toast `Undo`: `Custom` Inside 21 again.
- [ ] New `e2e/kit-next-masters-r84-grid-source.spec.ts` pins a, b, c and the M257 check; existing masters specs
      stay green.
- **Browser check:** kit `#/next` `master-items` scenario `The list, a row under the pointer`: B, `Custom`, Bottom 20;
  `None` from A's `Custom`; `Reset to master` then `None`.
