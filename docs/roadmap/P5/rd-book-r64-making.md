# rd-book-r64-making

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-r64-making
Status: done

## Scope

Round 64 of the redesign stage `rd-book` (Designer parity 2026-12-08, NOT PASS): two Musts on the new kit's `book-making` scenario (hand-off rd-book 4.1, Studio `02e`, `02f`). Kit only, new tree (`uikit/next/`).

- [x] M203 Reading: the size button says `28 × 21 cm` alone until the pages are planned (Reading, Sorting); from the flight into the book on, the page count joins it, as before
- [x] M204 Into the book: the status line says `Sorted by date taken.` then `Laying out 26 pages` in 600, 275 × 28 at x 582.5 (1440 × 900)
- [x] e2e `e2e/kit-next-book-r64-making.spec.ts`; `e2e/kit-next-book-making-fly.spec.ts` follows the new status text
- **Browser check:** `/uikit/next/#/full/book-making?scenario=Reading&hold=1` at 1440 × 900: size button `28 × 21 cm`; `?scenario=Into the book&hold=1`: status line `Sorted by date taken. Laying out 26 pages`, 275 × 28 at x 582.5, the second sentence 600
- **Done when:** the new spec and `e2e/kit-next-book-making.spec.ts` are green; the Designer's decisions of this parity kept (Skip ends the play, stills differ by moment only, the kit's easing follows the demo)
- **UI kit:** `uikit/next/src/book/Making/MakingDemo.tsx`, `uikit/next/src/frame/TopBar/TopBar.tsx` (`UI ref: uikit#/feature/book-making`)
