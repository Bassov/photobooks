# rd-foundation-list-menu

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-list-menu
Status: done

## Scope

Redesign program stage `rd-foundation`, Round 51 (Designer parity 2026-12-07, NOT PASS): Musts M166 and M168, kit only, new tree `uikit/next/` only. Design: Studio `screens/21-kit-feedback.js` "Lists" and `kit.css` `.k-list`, `.k-li`, `.k-mi` (mock-ups `20`, `21`, `22`). Owner decisions D8 (no interface size), D9 (no Cyrillic) and D10 hold.

- [x] M166 `List` (card Lists): rows 538.98 × 54 across the card between hairlines, not a floating box (no radius 12, no menu shadow: `ListBox.css` styled every `.pk-list`); the selected row marked by its 3 px ink bar at the left edge; a row's chevron 16, the selected row's 14; the first row's facts on one line
- [x] M168 Menu rows: the leading icon 16 on every menu with icons (`MenuItem` mark, the select list's mark), so the words start 36 px into the row; key hint `kbd.pk-mi-keys` 11.5 / 400
- **Browser check:** `/uikit/next/#/components` at 1440: the Lists card (rows across the card, the bar on "Saal 28 × 21"), the Menus card's marks and keys, the Select and list card's "New print shop…"
- **Done when:** new `e2e/kit-next-rd-foundation-list-menu.spec.ts` pins both Musts (geometry ≤ 0.5 px, colours and weights exact, the ink bar and the hairlines by paint); `e2e/kit-next-lists.spec.ts`, `e2e/kit-next-overlays.spec.ts`, `e2e/kit-next-fields.spec.ts` and `e2e/kit-next-settings-shops.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
