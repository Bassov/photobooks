# rd-design-view

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-view
Status: done

## Scope

Redesign program stage `rd-design`, item D2 (Owner 2026-12-05): the view layer of Design mode in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.7 ("The view switches", `06c`) and the guide rows of its table (`05`, `06b`); the Designer spec `rd-design` (§3 rows DesignSurface, Rulers, GuideLine; §4.0 the switches; §4.10 Guides; §4.12 keys; §5 GR01, GR02, GR07, GR08; §6 D2; §7 D2), `rd-masters` 4 (a master's guide on a spread) and rd-frame's guide sentence and `Guide locked`. Owner decisions D8 (no interface size), D9 and D10. Guide snap, the lying line and equal gaps are D5.

- [x] `Rulers` (22 px, `#f7f8f6`, hairline on the inner side; corner `mm`; a tick every 5 mm, a figure every 50 mm, the spine's mark), following the table's camera; with the rulers on the spread is fitted at 54, 233 (`RULER_INSETS`)
- [x] `GuideLine`: 1 px cyan across the whole table on a 7 px hit strip; the spread's two guides of pages 7–8 (kit.js `GUIDES`)
- [x] Guide gestures (`demo/useGuides.ts`): pulled out of a ruler, moved after 3 px with rd-frame's sentence on the status line, gone when let go over its ruler or outside the table; Esc, a lost pointer and blur give it back; a master's guide does not move and a drag shows `Guide locked` for 2.5 s
- [x] The four switches (already in `SpreadBar`) hide their layers; their keys `Ctrl '`, `Ctrl ;`, `Shift S`, `Shift R` on the spread; the state is kept per scenario across a reload (`demo/useViews.ts`)
- [x] Scenarios: GR01 `Grid on` now with the rulers, GR02 `All switches off`, GR07 `A guide moved and taken away`, GR08 `A master's guide`
- [x] `e2e/kit-next-design-view.spec.ts`; D1's `kit-next-design-surface.spec.ts` pins the spread at 54, 233 (GR01 has rulers now)
- **Browser check:** `/uikit/next/#/full/layout-grids-render-snap?scenario=A guide moved and taken away` at 1440 × 900: rulers along the top and left with `mm` in the corner; drag out of the left ruler, a cyan guide follows and the status line says `Vertical guide at … mm on the left page`; drag it again, it moves; drop it on the left ruler, it is gone. `A master's guide`: dragging the guide at 14 mm does nothing and says `Guide locked`. `All switches off`: four grey icons with no ground; turn some on, reload, they stay on.
- **Done when:** `e2e/kit-next-design-view.spec.ts` green at 1440 × 900 for the §6 D2 check (rulers 22 px, corner `mm`; spread at 54, 233 with rulers; each switch hides its layer and keeps its state after a reload; off icon `--ink-3` with no ground, by paint; a guide dragged from a ruler, moved, dropped on the ruler is gone; a master's guide does not move and the sentence shows); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
