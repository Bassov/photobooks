# rd-design-r76-guide-undo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-r76-guide-undo
Status: done

## Scope

- [ ] M242 (rd-design p3, kit `uikit/next/` only): in `layout-grids-render-snap` / "A guide moved and taken away"
      a guide pulled out of a ruler, moved, or dragged away is one undo step each (`Add guide`, `Move guide`,
      `Delete guide`; Spec rd-design 4.10). Ctrl Z restores the guide state of the step before, Ctrl Shift Z
      replays it; a frame drag between guide steps undoes in order.
- [ ] e2e `e2e/kit-next-design-r76-guide-undo.spec.ts` pins it at 1440×900.
- **Browser check:** kit `#/full/layout-grids-render-snap?scenario=A guide moved and taken away`: pull guide out,
  move 380→420, drag it away; three Ctrl Z give 420, 380, none; Ctrl Shift Z replays them.
