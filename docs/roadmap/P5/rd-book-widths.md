# rd-book-widths

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-widths
Status: done

## Scope

Redesign program stage `rd-book`, item B20, the last of the stage (after F15 `kit-next-widths`; Owner 2026-12-05): the stage's pages at every width in the new kit, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-book` (§6 B20, §7 B20), the narrow rules of `rd-foundation-1` §1–4, `rd-cover-3` for the label row. Owner decisions D8 (no interface size), D9 and D10.7 / D10.11.

- [x] The eight pages of `uikit/next/src/pages/rd-book.ts` (`spread-list-panel`, `book-making`, `drag-place-replace`, `crop-in-frame`, `pasteboard-workspace`, `layouts-shuffle`, `missing-files`, `tray-photos`), the screen `book`, the pages in the full view and the scenarios that set the window, grow the book or open a sheet, popover or menu are rows of `e2e/kit-next-widths.spec.ts`: no page-level sideways scroll, nothing outside the window except inside a box that clips or scrolls, the bar's children do not overlap
- [x] What fails inside the stage's lane (`uikit/next/src/book/**` less the neighbours' files) is fixed; what fails outside it is listed in the PR with file and width
- [x] The screen is marked `built: true` in `uikit/next/src/pages/rd-book.ts`; its index picture `uikit/next/public/shots/book.webp` is taken from the built kit
- **Browser check:** `/uikit/next/#/full/spread-list-panel?scenario=Window%201024` at 360 wide: no sideways scroll; `/uikit/next/#/`: the book tile shows the built whole book
- **Done when:** `e2e/kit-next-widths.spec.ts` green with the book rows; every `e2e/kit-next-book-*.spec.ts`, `kit-next-index` and `kit-next-pages` still green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `src/**` untouched
