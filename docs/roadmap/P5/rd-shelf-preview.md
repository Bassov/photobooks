# rd-shelf-preview

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-preview
Status: done

## Scope

Redesign program stage `rd-shelf`, item H10 (after H8 `rd-shelf-play-full` #837, H9 `rd-shelf-zoom` #844; rd-frame R9 on main): Preview's book, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-shelf` (4.5, `editor/preview.js` `build`, `place`, `setAjar`, `openBook`, `closeBook`, `onKey`, `editor.css` `.pvw-*`) and the Designer spec `rd-shelf` (§2 tree, the `ps-` class rule and the box rule, §3 `PreviewBook`, §4.7, §5 `site-preview-mode`, §6 PV03, §7 H10). Owner decisions D8 (no interface size), D9 (no Cyrillic work, no walkthrough) and D10. The wiring into the editor frame (`FrameDemo`'s slot, rd-frame R10) is the next item; `pages/rd-shelf.ts` is #842's and is not edited.

- [x] `shelf/PreviewBook/`: `PreviewBook` (the part rd-frame's `PreviewHost` takes in its `book` slot) and `preview.ts` + css: the book being edited (`hero`) closed and turned 24° in the hand under the Preview's strip; the pointer resting on it opens it ajar (ry 10, cover 126) and moving across it thumbs through it; a click, Enter, → or the strip's `Open the book` opens it at the cover in the reader; `Close the book` returns it to the hand
- [x] `shelf/site/reader.ts`: `form: "preview"`: the way back reads `Close the book`, no `Copy link`; Play, All pages, Full screen as on the site; the end card has `Close the book` only; `escape()` for a host that hears Esc first
- [x] Esc one layer a press: All pages, full screen, zoom, the reader, then the Preview (the editor under it unchanged)
- [x] Scenarios PV01 `Preview`, PV02 `In the hand`, PV03 `Spread 2`, PV04 `Full screen`, PV05 `End card` in `shelf/scenarios/site-preview-mode/`, the frame of rd-frame with its `PreviewHost` open
- [x] `e2e/kit-next-shelf-preview.spec.ts`
- **Browser check:** `/uikit/next/#/full/site-preview-mode?scenario=Preview` at 1440 × 900: the editor frame under the Preview, `Oahu, February 2026` closed at 24° in the middle with the hint under it; the pointer on it opens it ajar; a click opens the reader at the cover with `Close the book`, Play, All pages, Full screen; Esc returns to the hand, a second Esc closes the Preview and the Preview button has the focus
- **Done when:** `e2e/kit-next-shelf-preview.spec.ts` green: PV03 / PV05 at ±0.5 px of measure.json `57-preview-reader` (`Close the book` 146 × 38 at 16, 11; Play 1105 / 79, All pages 1188 / 110, Full screen 1302 / 122; title 153 wide at 643.5; book 1310 × 491 at 65, 188.5; `3–4 / 30`), PV04 with `Exit full screen` 147 at the right edge 1424 (`58` fig 3, 4), PV01 / PV02 by the Studio's `place()` sums and poses, no `Copy link`, the Esc order, one paint check that the book shows inside the host; settled by state, not the wall clock; `kit-next-shelf-*`, `kit-next-pages` and `kit-next-frame-preview` specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `frame/**` untouched
