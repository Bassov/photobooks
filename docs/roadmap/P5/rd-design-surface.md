# rd-design-surface

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-surface
Status: done

## Scope

Redesign program stage `rd-design`, item D1 (Owner 2026-12-05): the spread in Design mode on the table, its grid under the photographs and what the master adds, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` (4.7 the view switches, 6) and the Designer spec `rd-design` (§2 tree, §3 rows DesignSurface, GridUnder, MasterItem, §5 GR01, §6 D1, §7 D1), its addendum `rd-design-1` (§7 D1: the manifest names FH12–FH15) and `rd-masters` §7 (D1: `MasterTag` takes `changed`; the tag 11.1 px from its item). Owner decisions D8 (no interface size), D9 and D10.

- [x] `uikit/next/src/design/demo/spreads.ts` (pages 7–8 as `05`: the five frames of `Hero + grid`, the text frame, the 6 × 4 grid in 18 / 21 mm margins, master A's two running heads and page 7's number; pages 11–12 as `06c`: two photos, master A's heads and both numbers) and `demo/state.ts` (the scenario's start: spread and view switches)
- [x] `DesignSurface` (the Design table's gradient, the paper and its shadow at Fit 1056 × 396 at 42, 223; empty frame ground and words; `role="application"`, `aria-label="Spread, pages 7–8"`), `GridUnder` (columns, row lines, margin boxes behind the photographs, shown with `Grid`), `MasterItem` with `MasterTag` (dashed outline, the tag 17 tall, `changed` look); lines and tags in screen pixels at any zoom
- [x] `design/scenarios.ts` (scenarios by glob, as rd-book), scenario GR01 `Grid on` (no rulers), `pages/rd-design.ts` rewritten once: the four listed features keep their slugs (the index pins 4), names and scenario lists from spec §5 (+ FH12–FH15), `built` from `hasScenarios`; the frame's `EditorFrame` table slot holds the surface, the inspector slot stays empty until D9
- [x] `e2e/kit-next-design-surface.spec.ts`
- **Browser check:** `/uikit/next/#/full/layout-grids-render-snap?scenario=Grid on` at 1440 × 900: the Design table's light gradient, pages 7–8 at 86 % with the cyan columns, row lines and margin boxes under the photos, the two running heads and the page number dashed with their tags `from master A`, `A`, `A`
- **Done when:** `e2e/kit-next-design-surface.spec.ts` green at 1440 × 900 for every §6 D1 check: table `linear-gradient(180deg, #e9ebe7, #e3e6e0)`; spread 1056 × 396 at 42, 223; 12 columns, 12 row lines, two margin boxes 454.5 × 328.1; master items dashed with their tags (17 tall, `A` 18 wide, `from master A` 87); the grid and a tag checked by paint once; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
