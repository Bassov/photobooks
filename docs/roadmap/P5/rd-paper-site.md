# rd-paper-site

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-paper-site
Status: done

## Scope

Redesign stage `rd-demo`, item P4 of Designer spec `rd-demo-1` (§3 `site` row and the Paper CSS block; §4.2 tiny steps; §4.4; §4.6 Preview and the site; §5 PV06, RD16; §6 P4; §7 P4; hand-off `rd-demo-1.md` 4.6; accepted `57b`; phase K, new kit tree `uikit/next/` only, lane `kit-next-shelf`). Depends: `rd-paper-styles-turn` (P2). `siteBookOf` for every spread is rd-demo X11.

- [ ] `shelf/site/engine.ts` / `engine.css`: `Slot` gains `angle?`, `look?`; `Spread` gains `texts?` (with `under`), `items?`; `renderSpread` draws items, then slots and texts by layer (`.ps-pb-slot[data-look][data-line] > .ps-pb-slot-in`, `rotate`; `.ps-pb-text[data-style] > div > div`), caption, fold; a slot with `photoId: null` is not drawn; with `items` defined the engine's folios are not drawn for that spread (items drawn also with `folios: false`). Rules under `.pk-site` with the Spec's numbers (1 px floor, 40 % line under 560 px, the W < 560 and W < 160 type steps)
- [ ] New `shelf/demo/designed.ts`: `siteSpreadOf(paper, base, frames)` turns `printed(paperOf(…))` into the engine's spread (engine photo ids; `frames`, the layout's, because `Paper` carries none), unit test
- [ ] Scenarios PV06 `A spread made in Design` on `site-preview-mode` (view 4 of `sets.hero()`) and RD16 `A spread made in Design` on `site-lightbox` (reader at view 4, `All pages` live); rows in `pages/rd-shelf.ts`
- [ ] New `e2e/kit-next-paper-site.spec.ts`: PV06 at 1440 × 900: pages 7–8 have no empty slot, items 2 + 1, texts 2, the own style's `lw` = W × 0.5 / 560 and inset = W × 6 / 560 + `lw`, turn 4°; the strip's picture W < 160 with the 40 % line; other pages keep the engine's folio. RD16 the same, and the `All pages` thumbnail of 7–8 shows both text frames (paint check)
- **Browser check:** kit `#/full/site-preview-mode?scenario=A spread made in Design`: pages 7–8 show Hairline, the own style turned 4°, Soft corners, the Title, Body, two heads and `7`, no empty frame, no engine folio there; `#/full/site-lightbox?scenario=A spread made in Design`: the same in the reader, its strip and `All pages`
- **Done when:** the new e2e and `designed.test.ts` / engine unit tests pass; every `e2e/kit-next-shelf-*.spec.ts` passes unchanged for the nine books; `uikit:qa:quick` green
- **Hard nos:** no edits to `uikit/src/**`, `src/**`, `uikit/scripts/qa.mjs`, `openspec/specs/`, `book/**`, `demo/**`, `design/**`, `ui/**`, `kit/**`, `components-page/**`, `styles/**`, `icons.ts`, `frame/**`, `masters/**`, other `pages/rd-*.ts`, existing `e2e/kit-next-shelf-*.spec.ts`, `e2e/kit-next-index.spec.ts`, `e2e/kit-next-pages.spec.ts`; no interface size (`?ui=`, `--ui-scale`, zoom)
- **UI kit:** `uikit/next` `#/feature/site-preview-mode`, `#/feature/site-lightbox`
