# rd-cover-widths

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-widths
Status: done

## Scope

Redesign program stage `rd-cover`, item C15, the last of the stage (after F15 `kit-next-widths`; Owner 2026-12-05): the stage's pages at every width in the new kit, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-cover` (§6 C15, §7 C15), the narrow rules of `rd-foundation-1` §1–4, addenda `rd-cover-1`–`rd-cover-3` (C15 unchanged). Owner decisions D8 (no interface size), D9 and D10.11.

- [ ] The three pages of `uikit/next/src/pages/rd-cover.ts` (`cover-editor`, `endpapers`, `book-settings`), the screen `cover`, the pages in the full view and the scenarios that set the window, open a list, popover or toast, or select a photo are rows of `e2e/kit-next-widths.spec.ts`: no page-level sideways scroll, nothing outside the window except inside a box that clips or scrolls, the bar's children do not overlap
- [ ] What fails inside the stage's lane (`uikit/next/src/cover/**`) is fixed; what fails outside it is listed in the PR with file and width
- [ ] The screen is marked `built: true` in `uikit/next/src/pages/rd-cover.ts`; its index picture `uikit/next/public/shots/cover.webp` is taken from the built kit
- **Browser check:** `/uikit/next/#/full/book-settings?scenario=Short%20window` at 360 wide: no sideways scroll; `/uikit/next/#/`: the cover tile shows the built Cover screen
- **Done when:** `e2e/kit-next-widths.spec.ts` green with the cover rows; every `e2e/kit-next-cover-*.spec.ts`, `kit-next-index` and `kit-next-pages` still green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `src/**` untouched
