# rd-design-type-lines

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-type-lines
Status: done

## Scope

- [ ] D27 of `rd-design` (Designer spec `rd-design-2` 1.4's lines, addendum `rd-design-2-1` §5; kit only, `uikit/next/`):
      a Title text frame shows the whole lines its height holds, counted from millimetres
      (`n = max(1, floor((H / 560 × 100 − 0.7) / 2.64 + 0.001))`, the title's own line height where set at another size);
      `PaperText` takes `fit?: number` → `--pk-lines`, `SpreadPaper.css` clips the lines' `<div>` (still the first child
      of `.pk-text-frame-box`) at `calc(var(--pk-lines, 2) * 1.2em)`. The `+` and `N line(s) hidden` come and go live
      during a handle drag.
- [ ] `TextFrame.tsx` passes `fit` from the frame's height in its host's millimetres; every `PaperText` / `TextFrame`
      caller is listed in the PR body as fixed or unchanged.
- [ ] Scenarios TX09–TX12 in `text-frames` (8 → 12) and `parent-spreads` nn 11 "Item typed in".
- **Done when:** `e2e/kit-next-design-type-lines.spec.ts` pins Spec §3 D27 at 1440 × 900 (TX01 S 155 held → 412.65 ×
  295.5, three painted lines, no `+`, no warning, guide line; on the way 20 px two lines + `+` + `1 line hidden`, 40 px
  three lines; Ctrl Z → H 39.8, `+` back; TX09–TX12 and `parent-spreads` nn 11 at section 2's numbers; TX10 E 30 →
  W 75.9; Titles of TX03–TX06 and the whole-book cell of pages 7–8 still paint two lines); scenario-count pins updated.
- **Browser check:** `text-frames` Typing: drag the S handle down to the guide and back, watch the third line and the `+`.
