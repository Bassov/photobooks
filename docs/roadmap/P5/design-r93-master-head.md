# design-r93-master-head

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r93-master-head
Status: done

## Scope

- [x] Round 93 M279 (Studio switch-accept hand-off C4): the sample master's running head is cut
      (`THAILAND, SUMMER 20`): its box is 150 px at 86 % (79.6 mm) and the capitals run 174–186 px, on
      `parent-spreads` / `Master A`, the scenarios built on it and master A's tile in the Masters row. The head's frame
      on the sample master becomes as wide as the page's type area (page width less inside and outside margins:
      280 − 18 − 18 = 244 mm), its text set to the outer edge (left page left, right page right). Short titles look as
      mock-up `10` draws them; a longer one shows whole.
- **Lane:** `uikit/src/masters/**` (sample master data) + its e2e only (no `src/`, `ui/`, `styles/`, registries).
- **Done when:** e2e in `e2e/kit-next-masters-*.spec.ts` measures the head text's run ≤ its box on Master A at 86 %
  and in the Masters row tile, both pages, the text aligned to the outer edge; existing pins of the head's width
  updated.
- **Browser check:** `/uikit/#/full/parent-spreads?scenario=Item selected at Fit`: both heads read
  `THAILAND, SUMMER 2026` whole, the left one from the left margin, the right one to the right margin.

## Done

- `uikit/src/masters/demo/masters.ts` `HEAD_W` = 244 / 560 (the page's type area); new
  `e2e/kit-next-masters-r93-head-fit.spec.ts` (86 % and the Masters row tile, both pages, run in box, outer edge);
  width pins moved in `kit-next-masters-item-edit`, `kit-next-design-type-{caret,lines,size}`, `r79-master-own`.
