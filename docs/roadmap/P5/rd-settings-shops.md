# rd-settings-shops

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-shops
Status: done

## Scope

Redesign program stage `rd-settings`, item T4 (Owner 2026-12-05): Print shops at rest in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-settings` 4.1, 4.7 and the Designer spec `rd-settings` (§0 the card 392, §3 rows SettingsCard, ShopList, ShopCard, §4.6, §5 `settings-print-shops`, §6 T4, §7 T4). Owner decisions D8, D9, D10 (D10.11). The card's "…" menu, Rename, Delete, wrong values and `demo/shopRules.ts` are T5; `IconButton` 28 is T5.

- [ ] `uikit/next/src/settings/`: `SettingsCard` (surface, radius `--r-float`, hairline ring and contact shadow, padding 6 20 8), `ShopList` (`For new books` select with the headings `Built in` and `Your own`; built-in rows with `Duplicate`, not choosable; own rows choosable, the picked one with the ink bar and the `right` arrow; none: the 44 line; `New print shop`), `ShopCard` at rest (the name's head 30 tall, four groups of number rows, label 150, field 194)
- [ ] `settings/demo/shops.ts`: the shops (`Generic`, `Lulu Photo book`, `Generic copy`), their numbers, their words, the facts line made from the kept numbers, copy names, the state hook; the Print shops column and card wired into T1's page slot
- [ ] scenarios PS01 A shop of your own, PS02 None of your own, PS08 Three of your own, PS09 For new books under `settings/scenarios/settings-print-shops/`
- [ ] `e2e/kit-next-settings-shops.spec.ts`; T1's screen-list pin: Print shops built
- **Browser check:** `/uikit/next/#/full/settings-print-shops?scenario=A shop of your own` at 1440 × 900: the list at 388, the card at 848, 132, 392 × 682.19; `Duplicate` on `Generic` adds `Generic copy 2` under `Your own` and picks it
- **Done when:** `e2e/kit-next-settings-shops.spec.ts` green: PS01, PS02, PS08, PS09 (grid `148px 420px 392px`, card 848, 132, 392 × 682.19, field 194, rows 54, the 44 line; a number kept changes the row's facts; `Duplicate` adds and picks), sizes ≤ 0.5 px, colours exact, visibility checked once by paint; no pin of `e2e/kit-next-index.spec.ts` / `kit-next-pages.spec.ts` moves (the screen stays not built until T10); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
