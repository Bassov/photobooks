# rd-foundation-list-row-text

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-list-row-text
Status: done

## Scope

Redesign program stage `rd-settings`, Round 53 (Designer parity 2026-12-07 03:05, NOT PASS): Must M178, kit only, new tree `uikit/next/` only. Design: Studio mock-ups `14`, `14g` and `kit.css` `.k-li`; evidence `shared/design/rd-settings/p/static.txt`. Owner decisions D8 (no interface size), D9 (no Cyrillic) and D10 hold.

- [ ] M178 `ListRow` (`ui/List`): the name's text at y 213.45 and the facts' at 236.05 in a 54 row, as on `14` (was 211.16 / 236.75: the facts line inherited 1.4, the Studio's is 11.5 / 1); fixed in `ui/List` so every caller moves (components card Lists, Settings Print shops, kit Credits)
- **Browser check:** `/uikit/next/#/full/settings-print-shops` (Wrong values) and `/uikit/next/#/components` card Lists at 1440: name and facts on the mock-up lines
- **Done when:** new `e2e/kit-next-list-row-text.spec.ts` pins name and facts text tops ±0.2 px at settings-print-shops and on every row of the Lists card; `e2e/kit-next-lists.spec.ts`, `e2e/kit-next-rd-foundation-list-menu.spec.ts`, `e2e/kit-next-settings-shops.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
