# rd-design-widths

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-widths
Status: done

## Scope

Redesign program stage `rd-design`, item D22, the last of the stage (after F15 `kit-next-widths`; Owner 2026-12-05): the stage's pages at every width in the new kit, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-design` (§6 D22, §7 D22), the narrow rules of `rd-foundation-1` §1–4, addendum `rd-design-1` (D22 unchanged). Owner decisions D8 (no interface size), D9 and D10.11.

- [ ] The eight pages of `uikit/next/src/pages/rd-design.ts`, the screen `design`, the pages in the full view and the scenarios that set the window, open a list, menu, popover or toast, or select a photo are rows of `e2e/kit-next-widths.spec.ts`: no page-level sideways scroll, nothing outside the window except inside a box that clips or scrolls, the bar's children do not overlap
- [ ] What fails inside the stage's lane (`uikit/next/src/design/**` except `DesignSurface`, `StyledFrame`, `demo`, `MasterItem`) is fixed; what fails outside it is listed in the PR with file and width
- [ ] The screen is marked `built: true` in `uikit/next/src/pages/rd-design.ts`; its index picture `uikit/next/public/shots/design.webp` is taken from the built kit
- **Browser check:** `/uikit/next/#/full/inspector?scenario=A%20short%20window` at 360 wide: no sideways scroll; `/uikit/next/#/`: the Design tile shows the built Design screen
- **Done when:** `e2e/kit-next-widths.spec.ts` green with the design rows; every `e2e/kit-next-design-*.spec.ts`, `kit-next-index` and `kit-next-pages` still green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `src/**` untouched
