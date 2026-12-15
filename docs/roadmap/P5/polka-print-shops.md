# polka-print-shops

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-print-shops
Status: done

## Scope

P44a of `rd-prod-w7` (spec §6 P44a: content, kit/product table, Musts S1–S12; §9 lane table; §11). Lane `shops`,
after P43a (#1196) and KS2 (#1184). UI ref `uikit#/feature/settings-print-shops`. D8 override (Owner 2026-12-05):
no interface size; Must S12 (saved size 150 %) does not apply. D9: book-page faces stay Inter, Lora. Editing
numbers, Rename, Delete, a built-in's card and the card's "…" are P44b. Read-only: `src/polka/kitSettings.ts`,
`src/polka/settings/{sections.ts,settingsStore.ts,SettingsScreen.tsx,settingsTestApi.ts}`, the print-profile
stores in `src/editor/**` / `src/core/**`. Off limits: `uikit/**`, `src/polka/settings/sections/{Site,Hosting,Library}.tsx`,
`e2e/polka-settings.spec.ts`, `src/polka/editor/**`, `src/polka/finish/**`, `src/polka/kit*.ts`,
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`,
`src/editor/session/**`, `src/editor/projectSession.ts`, `src/shelf/**`, `src/site/**`.

- [x] `src/polka/settings/sections/Shops.tsx` replaces the stand-in (kit `ShopList`, `ShopCard` through
      `kitSettings.ts`); Shops is listed, Site / Hosting stand-ins unchanged.
- [x] `src/polka/settings/shopModel.ts` (+ unit test): profile ↔ kit `Shop` with §6's field map (`trimMinMm` →
      `smallest` … `dpi.warn / min` → `warnUnder / minimum`); hidden fields kept.
- [x] `Built in` = the product's catalog (today `Generic`); `Your own` = `customs` in saved order; PS02 line when none.
- [x] Facts under a name by kit `factsOf` (3.175 printed 3.175).
- [x] `Duplicate` → `duplicatePrintProfile` named by kit `copyName`, saved at once, picked. `New print shop` (PS06)
      → `newPrintProfile()` with the kit's free name, saved at once, picked.
- [x] PS09 `For new books` → `setDefaultPrintProfileId`; a book already made keeps its shop.
- [x] `e2e/polka-print-shops.spec.ts` against `/uikit/#/full/settings-print-shops?scenario=<name>&still=1`: S1
      (as far as P44a draws, read-only), S2, S9, PS09 (kept across reload), S11 (1024, 900, 480). S3–S8, S10 left
      for P44b.
- **Browser check:** `?ui=polka`, open Settings → Print shops: the list matches the kit page; Duplicate twice
  gives `Generic copy`, `Generic copy 2`; `For new books` holds across reload.

## Done when

- S1, S2, S9, PS09, S11 pinned in `e2e/polka-print-shops.spec.ts` and green; the shopModel round-trip unit test
  covers every mapped field (profile → Shop → profile equal on the mapped fields, hidden fields untouched);
  `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
