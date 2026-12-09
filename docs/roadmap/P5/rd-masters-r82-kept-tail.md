# rd-masters-r82-kept-tail

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r82-kept-tail
Status: done

## Scope

Round 82 of the redesign stage `rd-masters` (Designer parity p9, kit only, `uikit/next/`). The tag's menu takes the
spread's standing master toast away on the next master change as the inspector's select does, a kept guide stands
for no master's guide, and the scenario's kept running head is built as one kept live (Spec rd-masters 134–138).

- [ ] M254: `Tag menu` and `Another master, changed items kept`: pages 7–8 on B, then A from the same tag: the B toast
      and its `Undo` are gone at once (≤1 frame) and stay gone 1.5 s later; a carried master goes through the same
      `choose`.
- [ ] M255: `A master's guide moved`, B, then A again: A's guide is drawn at y 26.9, locked (a drag says `Guide
locked`), beside the kept guide at 45.76, which still moves.
- [ ] M256: `Master changed from the inspector` opens with its kept head at 188.55, 9.52, 148.85 × 16.24, panel W
      78.9, equal to the head kept live.
- [ ] New `e2e/kit-next-masters-r82-kept-tail.spec.ts` pins the three Musts (paint check by hit test and pixels);
      existing masters specs stay green.
- **Browser check:** kit `#/next` `master-tag` scenario `Tag menu`: B then A on 7–8; `master-items` scenario `A
master's guide moved`: the select takes B, then A, both guides dragged; `Master changed from the inspector`: a
  click on the kept head, its W field.
