## Decisions

1. `shopModel.ts` maps a profile to the kit's `Shop` with §6's field map; `bleed` is `draftBleed` (a built-in
   range reads as its 3 mm and is kept when unchanged); a table spine reads as its first row, `withNumbers` keeps
   it. Hidden fields (`coverBleedMm`, `output`, marks, limits, `minFontPt`, endpapers) pass through untouched.
2. The section reads `printProfilesStore` with `useSyncExternalStore`; it owns only the picked id. At rest the
   first shop of one's own is picked (the kit's list at rest); Duplicate / New print shop pick what they made.
3. Names: kit `copyName` / `freeName` over the customs' names (`Generic copy`, `Generic copy 2`, `New print
shop`). `duplicatePrintProfile` makes the copy, `savePrintProfile` renames it at once; `newPrintProfile` is saved
   at once.
4. No card: `SettingsScreen` (P43a, read-only) passes none, and §2 holds the list alone until P44b.
5. Door: `ShopList`, `shops`, `shopRules` in `kitSettings.ts`, its test and `SETTINGS_MODULES`; `ShopCard` is held
   back (`exactOptionalPropertyTypes` errors in the kit file).

## Touch-set & Test Plan

| File                                         | Why                                                    |
| -------------------------------------------- | ------------------------------------------------------ |
| `src/polka/settings/shopModel.ts`            | profile ↔ Shop, lists, Duplicate / New / For new books |
| `src/polka/settings/shopModel.test.ts`       | round trip of every mapped field, hidden fields kept   |
| `src/polka/settings/sections/Shops.tsx`      | the section (kit `ShopList`)                           |
| `src/polka/settings/sections/Shops.test.tsx` | PS02, saved order, S9, PS06                            |
| `src/polka/settings/sections.test.ts`        | Print shops now listed                                 |
| `src/polka/kitSettings.ts`                   | three door lines                                       |
| `src/polka/kitSettings.test.ts`              | the door's module list                                 |
| `scripts/check-polka-tree.mjs`               | `SETTINGS_MODULES` lines (T1)                          |
| `e2e/polka-print-shops.spec.ts`              | S1, S2, S9, PS09, S11 vs the kit's scenarios           |

Reuse: kit `ShopList`, `factsOf`, `copyName`, `freeName`; editor `draftBleed`, `isTableSpine`, the store.
