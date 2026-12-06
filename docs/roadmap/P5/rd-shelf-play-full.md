# rd-shelf-play-full

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-play-full
Status: done

## Scope

Redesign program stage `rd-shelf`, item H8 (after H4 `rd-shelf-reader`, #832): Play and Full screen in the reader of the personal site, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-shelf` (4.3, `editor/full/screens/_shelf.js` `ICON`, `tools`, `dwell`, `editor/full/shelf-kit.css`) and the Designer spec `rd-shelf` (§2 tree and its Designer decisions, §3 the reader's commands, the wait line, the phone counter, §4.4, §5 scenario names, §6 RD01–RD04, RD10, RD11, RD13 and Play in RD12, §7 H8). Owner decisions D8 (no interface size), D9 (no Cyrillic work, no walkthrough) and D10. Zoom (H9) and `PreviewBook` (H10) are later items with clean slots here.

- [ ] `shelf/site/play.ts`: Play, the 4000 ms wait after a turn has ended, the line under the current spread's picture, the stops (end card, any key, a press or drag but on Pause, All pages, `visibilitychange`); `Play` on the end card starts again from the cover
- [ ] `shelf/site/fullscreen.ts`: Full screen of the site's root, the word after `fullscreenchange`, absent without `document.fullscreenEnabled` and in the one-page form; at rest after 2000 ms the bar and the strip fade and take no pointer, a move or a key brings them back (that key does nothing else); Esc leaves full screen before the book
- [ ] `shelf/site/reader.ts` + css: the four commands (`Play`, `All pages`, `Copy link`, `Full screen`), the 1180 rule (icon commands under 1180 px of box width), the phone's counter (`Play` 40 × 36 beside the counter)
- [ ] Scenarios RD01 `Spread`, RD02 `Playing`, RD03 `Full screen`, RD04 `Full screen, at rest`, RD10 `No full screen`, RD11 `Window 1024`, RD13 `Phone, playing` in `shelf/scenarios/site-lightbox/`; Play in RD12 `Phone`
- [ ] `e2e/kit-next-shelf-play-full.spec.ts`
- **Browser check:** `/uikit/next/#/full/site-lightbox?scenario=Playing` at 1440 × 900: `Dublin, on foot` at `7–8 / 16` with `Pause` held light, the line under the spread's picture at 45 %; a pointer move lets it run and the next spread turns; a key stops it; `Full screen, at rest` shows the spread alone, a move brings the bar back; `Window 1024` shows four icon commands; `Phone` has Play beside the counter
- **Done when:** `e2e/kit-next-shelf-play-full.spec.ts` green: RD01–RD04, RD10, RD11, RD13 and Play in RD12 at ±0.5 px of measure.json `56-reader-tools`, `56b-reader-playing`, `56c-reader-full-screen`, `56e-reader-phone`; one paint check that the full-screen reader at rest shows the spread and no bar; Play driven by the page clock; `kit-next-shelf-*` and `kit-next-pages` specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
