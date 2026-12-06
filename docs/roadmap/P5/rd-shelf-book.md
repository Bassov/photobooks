# rd-shelf-book

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-book
Status: done

## Scope

Redesign program stage `rd-shelf`, item H1 (Owner 2026-12-06): the book object of the personal site, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-shelf` (`core/engine.js`, `core/book3d.js`, the shelf demo) and the Designer spec `rd-shelf` (§5 scenario names, §6 "Book", §7 H1). Owner decisions D8 (no interface size), D9 (no Cyrillic work, no walkthrough) and D10. H2–H10 build the pages on top.

- [x] `shelf/site/engine.ts` + `engine.css`: port of `core/engine.js` 1–747 and 941–1173, every number unchanged (not 748–940)
- [x] `shelf/site/book3d.ts` + `book3d.css`: port of `core/book3d.js` / `.css`, every pose and spring unchanged; the camera perspective kept
- [x] Both under the `pk-site` root (`shelf/site/site.css`, `root.ts`) with `ps-` classes and the box rule: `@container pk-site`, `absolute` not `fixed`, `cqw` / `cqh`, root ResizeObserver
- [x] `shelf/demo/books.ts`: the sets one, eight, `first(n)`, hero; the hundred planned on first use
- [x] Photographs in `uikit/next/public/shelf/<series>/<nn>-<size>.webp` with `CREDITS.md` and the typed manifest `shelf/demo/manifest.ts`: 160 and 640 for all nine series; 1600 for Ruby, "Dublin, on foot" and the hero book
- [x] `pages/rd-shelf.ts` written once: three features, all §5 scenario names, every flag `built: false`, scenario folders collected by glob (`shelf/scenarios/<slug>/`)
- [x] Hidden feature `shelf-book` (screen `shelf-parts`, hidden): one book in each pose, `Facing`, `Spine`, `Ajar`
- [x] `e2e/kit-next-shelf-book.spec.ts`
- **Browser check:** `/uikit/next/#/full/shelf-book?scenario=Facing` at 1440 × 900: Ruby, red cloth round its photograph, stands turned 24° where the demo holds it in hand at SH01; `Spine` shows the spine at the row's first place; `Ajar` the book a little open, its leaves showing
- **Done when:** `e2e/kit-next-shelf-book.spec.ts` green: the Ruby box at facing ±0.5 px of measure.json `demo-1440` handStage[0]; the poses spine, facing, ajar exist; the cover checked by paint; no class leaks outside `.pk-site`; `kit-next-index.spec.ts` counts unchanged and not edited; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
