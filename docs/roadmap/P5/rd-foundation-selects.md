# rd-foundation-selects

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-selects
Status: done

## Scope

Redesign program stage `rd-foundation`, item F13 (Owner 2026-12-05): the selects that stand in for lists with no room in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1` (`.ks-pick`, mock-up `19c`), the Designer specs `rd-foundation` (bar and components page base values) and `rd-foundation-1` (§1.1 the bar, §1.4 the F13 lines, §5 the F13 check). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces) and D10 (no Walkthrough).

- [x] The bar under 720: padding `0 12px`; the nav becomes one `MenuTrigger` button (`aria-label="Kit pages, <entry>"`, h 32, padding `0 9px 0 12px`, radius `--r-ctl`, 13.5 / 600 ink, `inset 0 0 0 1px var(--edge)`, gap 7, caret 11 px `--ink-2`; hover `--edge-hover`; open `inset 0 0 0 1.5px var(--ink)` on `--surface`); its `Menu` 248 wide, 4 px under, left edges in line, three link items with the current one `checked`, Archive to `../index.html#/`; pager stays at the right; under 360 the button shrinks with an ellipsis and nothing overlaps at 320. 720 and wider unchanged
- [x] The components page under 1100: a Section row 58 tall, sticky under the bar, `--paper`, z 4, "Section" 12.5 / 400 `--ink-2` as the label of a `Select` size 34, 240 wide on `--surface` (`flex: 1 1 0` under 720); its list holds the side list's five headings and its rows (built from the same cards: 22 today, 25 once F7 and F14 add theirs), with the section 3 limits. 1100 and wider unchanged
- [x] The card in view: the first card whose bottom edge lies below the row's bottom edge (1100 and wider: below the view's top edge, the same rule marks the side row); a card with no row counts as the row before it. Choosing a row scrolls its card's top to 12 px under the row and sets `#/components/<section>`; the chosen row stays current until the next scroll by hand
- [x] `e2e/kit-next-selects.spec.ts`: the bar at 390 (button x 130.83, 93 × 32 for "Screens", the menu of three, the tick, Archive's href, hover / open box-shadows); at 320 and 359 no overlap between the bar's children, ellipsis on the button; at 1024 the Section row sticks while scrolling (58 tall, painted), reads the card in view after a manual scroll, choosing a row puts the card 12 px under the row and sets the hash, the list's limits at 1024 × 768 (top 106, 654 tall); at 390 the select fills the row; at 1440 no Section row and the side list still marks the card in view
- **Browser check:** `/uikit/next/#/components` at 1024 and 390: the Section row sticks, reads the card in view, choosing a row scrolls; the bar's page button and its menu at 390
- **Done when:** `e2e/kit-next-selects.spec.ts`, `e2e/kit-next-tree.spec.ts`, `e2e/kit-next-buttons.spec.ts`, `e2e/kit-next-overlays.spec.ts` and `e2e/kit-next-fields.spec.ts` green, `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
