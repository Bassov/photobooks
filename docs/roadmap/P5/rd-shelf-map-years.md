# rd-shelf-map-years

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-map-years
Status: done

## Scope

Redesign stage `rd-shelf`, item H12 (Designer spec `rd-shelf-1`, addendum to `rd-shelf` 4.3 and 6; phase K, new kit tree `uikit/next/` only). On the long shelf's map a year label under the book's name stays drawn (SH08: the top 4 px of `2015` stand over `Patagonia`'s name), and on the 30-book map a name wider than the map runs past its right end and is cut by the window.

- [ ] `uikit/next/src/shelf/site/map.ts`: a year label gets `is-under` while the name is shown and `label.right > name.left − 8 && label.left < name.right + 8` (map's own px; labels read once in `years()`; checked at the end of `over()` and `years()`); `shelf.ts` unchanged
- [ ] `map.ts`: a name wider than the map ends at the map's right end (`left = width − w`), stem on its tick; narrower names unchanged
- [ ] `map.css`: `.is-under` opacity 0, `opacity var(--t-state) var(--ease-out)` transition, none under reduced motion; the name still appears at once
- [ ] `e2e/kit-next-shelf-map.spec.ts`: SH07 years at 1 + transition; SH08 `[1,1,0,1]` with label boxes unchanged, ticks 60 / 67 / 99, off the map, two `transitionend`; drag shows every year; reduced motion; SH06 tick 19 name 1197–1412, stem 1370.5, every name ends ≤ 1412.5; paint check of `2015`
- **Browser check:** kit `#/full/personal-site?scenario=100 books, along the row` at 1440 × 900: `2015` not shown under `Patagonia 2014`; `30 books`, pointer on tick 19: `Cornwall with the cousins` at x 1197–1412
- **Done when:** the e2e above pass; other `kit-next-shelf-*` and `kit-next-pages` specs green; `uikit:qa:quick` green
- **Hard nos:** no edits to `shelf/site/shelf.ts`, other `shelf/site/*.ts`, the old kit tree (`uikit/src/**`), `src/**`, `openspec/`; no interface size (`?ui=`, `--ui-scale`); no loosened tolerance
- **UI kit:** `uikit/next` `#/feature/personal-site`
