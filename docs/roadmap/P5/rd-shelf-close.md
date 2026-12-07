# rd-shelf-close

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-close
Status: done

## Scope

Redesign program stage `rd-shelf`, item H11, the last of the stage (after H5, H7, H9, H10; Owner 2026-12-05): close the Shelf screen in the new kit, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-shelf` (§2 tree rules, §5 the pages and their notes, §7 H11) and the Studio hand-off `rd-shelf` (3 and 4). Owner decisions D8 (no interface size), D9 and D10.10 / D10.11.

- [ ] The three pages `personal-site`, `site-lightbox` and `site-preview-mode` carry notes (What, Where, Why, Keys, Edges) from hand-off 3 and 4: keys ← →, Page Up, Page Down, Space, Home, End, `G`, `+`, `−`, `0`, Esc, Enter on the shelf; edges are the coverage rows marked gone (no scrolling case, no carousel, no arrows, no double click)
- [ ] The three pages are rows of `e2e/kit-next-widths.spec.ts` and fit at 1280 × 720 and 1024 × 768: no page-level sideways scroll, nothing outside the window except inside a box that clips
- [ ] The screen is marked `built: true` in `uikit/next/src/pages/rd-shelf.ts`; its index picture `uikit/next/public/shots/shelf.webp` is taken from the built kit
- [ ] The not-built screen test in `e2e/kit-next-pages.spec.ts` (Shelf was the last not-built screen) is replaced by a built check: the three pages listed, the notes shown, the index tile's picture loaded and painted (pixels)
- **Browser check:** `/uikit/next/#/screen/shelf`: no "Not built yet", three pages listed; `/uikit/next/#/feature/site-lightbox`: the notes list the keys; `/uikit/next/#/`: the Shelf tile shows the built shelf
- **Done when:** `e2e/kit-next-widths.spec.ts` green with the shelf rows at 1280 × 720 and 1024 × 768; every `e2e/kit-next-shelf-*.spec.ts`, `kit-next-pages` and `kit-next-index` still green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `src/**` untouched
