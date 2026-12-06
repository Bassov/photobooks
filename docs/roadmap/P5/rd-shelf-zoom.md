# rd-shelf-zoom

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-zoom
Status: done

## Scope

Redesign program stage `rd-shelf`, item H9 (after H8 `rd-shelf-play-full`, #837): zoom in the reader of the personal site, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-shelf` (4.4, `editor/full/screens/_shelf.js` `zoom`, `zoomBar`, `editor/full/shelf-kit.css` `.sk-zoom*`) and the Designer spec `rd-shelf` (§2 tree and its Designer decisions, §3 the zoom bar, §4.5, the Esc layers, keys `+` `−` `0`, §5 scenario names, §6 RD05 and RD14, §7 H9). Owner decisions D8 (no interface size), D9 (no Cyrillic work, no walkthrough) and D10. The Preview's form (H10 `PreviewBook`) is a later item with a clean slot here.

- [ ] `shelf/site/zoom.ts`: `z` in [1, 3]; `+` / `=` and `−` × and ÷ 1.5 about the box's middle over `--t-move`; Ctrl with the wheel `z × exp(−deltaY × 0.01)` about the pointer at once; pinch about the fingers' middle; under 1.02 at the gesture's end (wheel: 160 ms quiet) back to fit; a drag pans, kept so that the box's middle never leaves the book; `0`, Esc and `Fit` return to fit over `--t-move`
- [ ] The zoom bar `ps-zoombar` (103 × 36, 22 from the foot, `round(z × 100) %`, `Fit`) and the zoomed state: the bar and the strip at opacity 0 and `inert`, cursor `grab` / `grabbing`, a click turns nothing
- [ ] `shelf/site/reader.ts` + css: the zoom hooks; Esc one layer a press (full screen, zoom, the book); every other reader key returns to fit first; Play stops when zoom begins; no zoom on the end card or in All pages
- [ ] Scenarios RD05 `Zoomed 2×` and RD14 `Phone, zoomed` in `shelf/scenarios/site-lightbox/`
- [ ] `e2e/kit-next-shelf-zoom.spec.ts`
- **Browser check:** `/uikit/next/#/full/site-lightbox?scenario=Zoomed%202%C3%97` at 1440 × 900: `Dublin, on foot` at `7–8 / 16` at 200 %, the bar and the strip gone, the zoom bar `200 %` `Fit` at the foot; a drag moves the book, `Fit` returns it; `Spread`: Ctrl with the wheel and `+` zoom in, `0` returns; `Phone, zoomed` shows the same bar on the page
- **Done when:** `e2e/kit-next-shelf-zoom.spec.ts` green: RD05 and RD14 at ±0.5 px of measure.json `56d-reader-zoom` (bar 103 × 36 at 668.5, 842; book 2620 × 982 at −92.2, −60.64; `Fit` back to 1310 × 491 at 65, 188.5), Ctrl wheel, `+`, `−`, `0`, the 102 % return, the pan's limit, a click does not turn, Esc order, Play stops on zoom, no zoom on the end card or in All pages; one paint check that the zoomed page and the zoom bar show; motion settled by events or the page clock; `kit-next-shelf-*` and `kit-next-pages` specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
