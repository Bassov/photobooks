# rd-foundation-pages

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-pages
Status: done

## Scope

Redesign program stage `rd-foundation`, item F11 (Owner 2026-12-05): the feature, screen, full-view, not-built, unknown and Credits pages of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` (4.8) and `rd-foundation-1` (4.1, 4.3), the Designer specs `rd-foundation` (6.4, 6.6, 6.7, 6.8, 6.9, 7 `kit-next-pages`) and `rd-foundation-1` (1.3, the Crumb row of 4, its F11 check line). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces) and D10 (no fold, no kind or milestone filter).

- [x] Feature and screen pages (`#/feature/<slug>`, alias `#/f/<slug>`, `#/screen/<id>`): crumbs (hover ink + underline, last crumb text), head (name + slug, reference `uikit#/feature/<slug>` / `uikit#/screen/<id>`, copy button whose tooltip reads "Copied" for 2 s, "On screen <name>"), Notes (open on a feature page, closed on a screen page, empty rows left out), the demo card (1440 × 900 stage scaled to the card), credit line, "Features on this screen" and the prev / next blocks
- [x] Scenario switch: `Segmented` while it fits the strip, else and always under 720 a `Select` 28 with `i of n`; writes `?scenario=`; Full view `#/full/<id>` keeps the scenario
- [x] Pager `‹ i / n ›` in the kit bar on feature and screen pages (`IconButton` 32, disabled at the ends, Alt ← → the same); hidden pages not counted
- [x] `kit-sample` built (EmptyState demo naming the scenario, "One", "Two", five-part notes) and hidden `kit-sample-long` (16 scenarios "One" … "Sixteen")
- [x] Not-built page (6.4) and unknown slug or id (6.8), also in full view
- [x] Credits (6.9 + 1.3): Typefaces, Code (React, React Aria Components; licence texts in `uikit/next/public/licences/`), Photographs (the series the new tree ships, cover photo beside each); one column under 1100
- [x] Widths (rd-foundation-1 1.3): columns `min(…, 100% − 48px)`, under 720 `100% − 32px`; head wraps under 720; Notes one column under 1100; strip under 720 (size label hidden, select fills); screen page strip 48 tall at 390
- [x] `e2e/kit-next-pages.spec.ts`
- **Browser check:** `/uikit/next/#/feature/kit-sample` at 1440, 1024 and 390: notes, scenarios (Segmented / Select), copy + "Copied", Full view keeps the scenario, pager + Alt ← →; `#/screen/kit-sample`; `#/feature/kit-sample-long` at 1440; a not-built page; `#/feature/nope`, `#/full/nope`; `#/credits` at 1440 and 1024
- **Done when:** `e2e/kit-next-pages.spec.ts` green (feature and screen page on `kit-sample`: notes open/closed, scenarios, full view keeps scenario, copy + "Copied", pager + Alt ← →, disabled ends; `kit-sample-long` Select at 1440 with `1 of 16`; `kit-sample` Segmented at 1024 and Select at 390; stage 1232 × 770 at 1280, 976 × 610 at 1024, 358 × 223.75 at 390 ≤ 0.5 px; crumb hover values; screen strip at 390 48 tall; not-built page; unknown slug and full-view id; Credits at 1440 and 1024 one column; bar links; no page-level sideways scroll at 1440 × 900, 1280 × 800, 1024 × 768, 390 × 844; stage, Copied tooltip and Select list checked by paint); `e2e/kit-next-tree.spec.ts`, `kit-next-index.spec.ts`, `kit-next-selects.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
