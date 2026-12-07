# rd-masters-widths

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-widths
Status: done

## Scope

Redesign program stage `rd-masters`, item M16, the last of the stage (after F15 `kit-next-widths`; Owner 2026-12-05): the stage's pages at every width in the new kit, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-masters` (§6 M16, §7 M16), the narrow rules of `rd-foundation-1` §1–4, addendum `rd-masters-1` (read-only). Owner decisions D8 (no interface size), D9 and D10.11.

- [ ] The four pages of `uikit/next/src/pages/rd-masters.ts`, the screen `masters`, the pages in the full view and the scenarios that open a menu, tooltip, toast or a name in place, or add masters, are rows of `e2e/kit-next-widths.spec.ts`: no page-level sideways scroll, nothing outside the window except inside a box that clips or scrolls, the bar's children do not overlap
- [ ] MR12: at 880 wide two masters a line, `New master` on the second line, the Masters row 385 tall; what fails inside the lane (`uikit/next/src/masters/**` except `MastersRow`, `CarriedMaster` and the demos of PR #939) is fixed, what fails outside it is listed in the PR with file and width
- [ ] The screen's index picture `uikit/next/public/shots/masters.webp` is taken from the built kit
- **Browser check:** `/uikit/next/#/full/masters-row?scenario=The%20default%20master%3A%20Delete%20off` at 360 wide: the tooltip stands inside the window; `/uikit/next/#/`: the Masters tile shows the built Masters screen
- **Done when:** `e2e/kit-next-widths.spec.ts` green with the masters rows and MR12; every `e2e/kit-next-masters-*.spec.ts`, `kit-next-index` and `kit-next-pages` still green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `src/**` untouched
