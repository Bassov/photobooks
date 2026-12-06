# rd-start-menu

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-menu
Status: done

## Scope

Redesign program stage `rd-start`, item S10 (Owner 2026-12-05): the "…" of Start's bar opens rd-frame's `MoreMenu`; kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-start` (1 sources, 2 tree, 3 the row StartBar, 4.2 "The "…" of the bar", 5 B18, 6 S10, 7 S10), the rd-frame spec 4.5 (`MoreMenu`), the Studio hand-off `rd-start` (mock-up `02c`). Owner decisions D8 (no interface size), D9, D10 (D10.5, D10.11).

- [x] `uikit/next/src/start/StartBar/`: the "…" is `frame/MoreMenu` as is (rows `Shortcuts`, `Settings`, no `Preview`; inert on Start), `--tint-on` while open; `menu={false}` keeps the logo alone
- [x] Scenario `start/scenarios/recents-home/18-more-menu.tsx` B18 `The “…” menu`: B01 with the bar's menu open
- [x] `e2e/kit-next-start-menu.spec.ts`; the `recents-home` scenario list / count pin in `e2e/kit-next-start-books.spec.ts`
- **Browser check:** `/uikit/next/#/full/recents-home?scenario=The%20%E2%80%9C%E2%80%A6%E2%80%9D%20menu` at 1440 × 900: the menu under the "…", `Shortcuts` `?`, `Settings`; in `Books` the "…" opens it, Esc and a click outside close it
- **Done when:** `e2e/kit-next-start-menu.spec.ts` green (the two rows in order; the menu's box equals rd-frame's `MoreMenu` box: width 188, rows 28, padding 6, ≤ 0.5 px, under the "…" at x 1390, y 11 at 1440 × 900; Esc and outside click close it, focus back on "…"; the open menu checked by paint); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/next/src/frame/**` untouched
