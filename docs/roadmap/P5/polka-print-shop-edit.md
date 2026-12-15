# polka-print-shop-edit

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-print-shop-edit
Status: done

## Scope

P44b of `rd-prod-w7` (spec §6 P44b: content, kit/product table, "What a kept number does to books"; Musts
S1–S12; §9 lane table; §11). Lane `shops`, after P44a (#1227), KS4 (#1230), KS2. UI ref
`uikit#/feature/settings-print-shops`. D8 override (Owner 2026-12-05): no interface size; Must S12 does not apply.
D9: book-page faces stay Inter, Lora. Lane widened (RESUME 1): `uikit/src/settings/ShopCard/ShopCard.tsx` types
only; `scripts/check-polka-tree.mjs` only the `'settings/ShopCard/ShopCard',` line in `SETTINGS_MODULES`.

- [x] `src/polka/settings/ShopCardHost.tsx` (kit `ShopCard` through `kitSettings.ts`) and
      `src/polka/settings/shopEdit.ts` (+ unit test); `sections/Shops.tsx`, `shopModel.ts` (`fromDraft`, hidden
      profile fields kept as saved).
- [x] PS01 a number checked on leave / Enter by kit `shopRules`; right → `savePrintProfile(fromDraft(…))` at once,
      no Save button. PS03 wrong: the value stays with the kit's sentence, outlined, nothing written; leaving the
      shop or the section puts back the kept number. Second rule: values the kit passes and `parsePrintProfile`
      refuses are not written (the kept number comes back).
- [x] PS05 Rename in place (`nameMax={60}`, empty → kept name, duplicates allowed); PS04/PS07 the card's "…":
      Rename, Duplicate, Delete… → `deletePrintProfile`, then the kit's `nextAfter`, else the list alone; PS06 New
      print shop: name in hand; PS08 Settings scrolls inside; a table spine is read-only and saved untouched.
- [x] Kept number and books: each kept number refreshes the open book through `savePrintProfile` →
      `refreshPrintProfile`, as the old dialog's Save did (not an undo step, `notAStep`).
- [x] e2e `e2e/polka-print-shops.spec.ts`: S1 (card rects at 1440, 392 wide, groups, units), S3–S9, S11 for the
      card. S10 waits on P37c (polka-book-settings-print, not merged).
- **Browser check:** `?ui=polka`, Settings → Print shops, duplicate Generic: the card beside the list; 0 in
  `Smallest page side` + Tab shows `Enter a number above 0.`, 150 + Tab is kept through a reload; Rename, Delete….

## Done when

- S1, S3–S9, S11 pinned in `e2e/polka-print-shops.spec.ts` and green; `shopEdit` unit tests cover keep / refuse /
  restore for every editable field and the second-rule cases; hidden profile fields byte-equal after an edit;
  `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
