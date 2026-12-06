# rd-settings-shop-edit

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-shop-edit
Status: done

## Scope

Redesign program stage `rd-settings`, item T5 (Owner 2026-12-05): a print shop of one's own edited in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-settings` 4.7 (`14g`, `52` figs 5 to 7) and the Designer spec `rd-settings` (§2 the `IconButton` 28 line, §3 `ShopCard` and the two questions, §4.2, §4.6, §5 PS03–PS07, §6 T5, §7 T5). Owner decisions D8, D9, D10. Uses T2's `useKept` and rd-foundation's `Menu`, `Dialog` read-only. `SettingsDemo.tsx` (T3's lane) is untouched: the card's commands travel on the picked shop. `pages/rd-settings.ts` is untouched (the screen stays not built until T10).

- [ ] `IconButton` `size={28}`: 28 × 28, radius `--r-sm`, icon 16; sizes 34 and 32 unchanged
- [ ] The card's "…" (`Rename, Duplicate, Delete…`), 6 px out to the right, open on `--tint-on`; its `Menu` 184 wide, the kit's 4 px under it, right edges together (184 × 107): `Rename`, `Duplicate`, a rule, `Delete…`
- [ ] Rename: the name becomes a field 28 tall, 9 px out to the left, 16 / 600, `--surface`, 1.5 px ink, the caret at the end; Enter or leaving keeps, Esc puts back, an empty name goes back; focus back on the "…" after a key
- [ ] `New print shop` and `Duplicate` (the list's or the menu's): the row added last under `Your own` and picked; a new one opens with its name in the field, all of it selected, and Generic's numbers; copies `<name> copy`, `<name> copy 2`, …
- [ ] `Delete…`: the question (`Delete “<name>”?`, `Books that use it keep its numbers.` and, for the shop new books start with, `New books will start with Generic.`; `Cancel`, `Delete print shop` in ink); after it the next shop of one's own is picked (the one before when it was last; none: the line and no card), focus on its row or on `New print shop`; `For new books` falls back to `Generic`
- [ ] `demo/shopRules.ts`: `Enter a number above 0.` (sides, `Fewest`, `Most`, `Step`, `Warn under`, `Minimum` empty or not above 0), `The largest side cannot be under the smallest.`, `Pages come in spreads: the step must be even.`, `<fewest> to <most> is not whole steps of <step>. Try <below> or <above>.`, `Minimum cannot be above Warn under.` and `Most cannot be under Fewest.`; `Bleed`, `Safe margin` and the four cover numbers may be 0; each number kept by `useKept`, the message 4 under its field (12 / 500 / 16.2, the row 66.38 with two lines)
- [ ] Scenarios PS03 Wrong values, PS04 The card's menu, PS05 Rename, PS06 New print shop, PS07 Delete
- **Browser check:** `/uikit/next/#/full/settings-print-shops?scenario=Wrong values` at 1440 × 900: the card 848, 132, 392 × 758.94 with `90` under `Largest page side` and `201` under `Most` outlined, each with its two-line message; the row at the left still reads `Bleed 5 mm, safe 8 mm, 24–200 pages`. `?scenario=The card's menu`: the "…" 28 × 28 at 1198, its menu 184 × 107 with the right edge at 1226
- **Done when:** `e2e/kit-next-settings-shop-edit.spec.ts` green: PS03–PS07 (card 758.94, the five sentences and `Most cannot be under Fewest.`; menu 184 × 107, right edges together; names of copies; the name selected for a new shop; Delete picks the next, the default falls back; `IconButton` 28 in its own lines); numbers from `measure.json` (`14g`, board `52`), sizes ≤ 0.5 px, colours exact, visibility checked once by paint; no pin of `kit-next-index.spec.ts` / `kit-next-pages.spec.ts` moves; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
