# rd-design-select

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-select
Status: done

## Scope

Redesign program stage `rd-design`, item D3 (Owner 2026-12-05): selecting a frame on the spread in Design, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.1 (under the pointer, selected, arrows) and `rd-design-1` 4.1; the Designer spec `rd-design` (§3 rows FrameOutline, Handles; §4.1; §5 FH01, FH02; §6 D3; §7 D3) and its addendum `rd-design-1` (4.1 the hit squares on a side under 30 px; §6 D3). Owner decisions D8 (no interface size), D9 and D10. Moving and sizing by drag are D4.

- [x] `FrameOutline` (hover 1 px ink outside the edge, selected 2 px; `open` edges drawn without their line) and `Handles` (eight 9 × 9 `--surface` squares, ring 1.5 px ink, on the corners and side middles; hit 15 × 15, on a side under 30 px a quarter of it), all in screen pixels at any zoom
- [x] Selection in `design/demo/`: a press on a frame selects it, Shift adds it or takes it out, a press on the paper or the table and Esc let go; arrows move the selection 1 mm, Shift 10 mm, kept on the spread; a frame under the pointer shows its 1 px line; `DesignSurface` draws the layer over the paper
- [x] Scenarios `frame-selection-handles`: FH01 `Frame selected` (the hero, `05c` without the menu), FH02 `Under the pointer` (`s1`, `37` 1.1) and `The smallest frame, 5 × 5 mm` (nn 16, the addendum's D3 check)
- [x] `e2e/kit-next-design-select.spec.ts`
- **Browser check:** `/uikit/next/#/full/frame-selection-handles?scenario=Frame selected` at 1440 × 900: the hero frame on page 7 with its 2 px ink line and eight white handles; a click on `s1` moves the selection, Shift-click adds the hero back, a click on the paper and Esc let go; arrows move the frame.
- **Done when:** `e2e/kit-next-design-select.spec.ts` green at 1440 × 900 for every §6 D3 check: hover line 1 px, selected 2 px around the hero (299.8 × 159.3 at 230.6, 256.9), eight handles 9 × 9 at its corners and middles (226.1, 252.4 first); a click on the paper and Esc let go; Shift click adds; arrows move X by 1 and 10 mm (1.886 and 18.86 px); a frame 9.43 px square: its eight hits do not overlap and a press on its middle lands on the frame; the line and a handle checked by paint once; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
