# rd-masters-r81-kept

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r81-kept
Status: done

## Scope

Round 81 of the redesign stage `rd-masters` (Designer parity p8, kit only, `uikit/next/`). A frame kept as the
spread's own when the spread takes another master stands for no master's item, its Text section is a text frame's in
every path, and the next master change takes the standing master toast away (Spec rd-masters 134–138, 200; rd-design
Spec 161–163).

- [ ] M251: back on a master after another, that master's items are all drawn with their tags beside the kept frame
      (A's left head at 33.93, 9.52 tagged `A`; B's title at 33.93, 82.23 tagged `B` after B, A, B); Del on the kept
      frame changes nothing else.
- [ ] M252: the kept running head's Text section shows the chip `Title` and `From photo` naming the spread's
      photographs on B, on `None`, back on A and when selected on B then taken to A.
- [ ] M253: the next master change of the spread takes the standing master toast and its `Undo` away at once.
- [ ] New `e2e/kit-next-masters-r81-kept.spec.ts` pins the three Musts (paint check by hit stack); existing masters
      specs stay green.
- **Browser check:** kit `#/next` masters `master-items` scenario `The list, a row under the pointer`: the select
  takes B, then A; a click on the kept head, Del; scenario `Master changed from the inspector`: a click on the kept
  head, then `None` and A; B's title overridden and moved, then A, then B.
