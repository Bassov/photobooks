# polka-kit-settings-shops

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-settings-shops
Status: done

## Scope

`[prep]` KS2 of `rd-prod-w7` (spec §1, §3 KS2 row, door rule and count rule, §7 spine rule, §9 lane
`kit-settings`, §11): the Print shops parts as views by props. No pixel changes: the kit draws exactly what it draws
today; the one behaviour change is `Spine per page` refusing 0. Only `uikit/src/settings/**`, the import paths of
`uikit/src/demo/{joinsSettings,session}.ts` and `src/polka/kitSettings.ts` (if the door needs no gate edit). Off
limits: `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`,
`uikit/src/{book,cover,shelf,design,finish}/**`, `src/polka/**` but `kitSettings.ts`, `src/shelf/**`, `src/core/**`,
`src/editor/**`. Other kit e2e unedited.

- [x] `uikit/src/settings/shops.ts`: `ShopNumbers`, `ShopNumber`, `Shop`, `ShopEdit`, `PickedShop`, `GROUPS`, the
      words `SHOPS`, `factsOf`, `copyName` with its `freeName`; `demo/shops.ts` keeps the sample shops, `useShops`,
      the scenarios' starts, and re-exports.
- [x] `ShopCard.tsx`: `fallback: string` (the name the Delete question says new books start with) in place of its
      `GENERIC_SHOP` import; `nameMax?: number` → the name field's `maxLength` (the demo passes none).
- [x] `settings/shopRules.ts` moved from `demo/` (re-export stays); `ABOVE_ZERO` takes `spinePerPage` (the
      product's schema refuses 0); a kit spec typing 0 there changes that line and the PR says so.
- [x] `settings/OutLink/outGate.ts`: a context, what a link that leaves does (default: it leaves); `OutLink.tsx`
      reads it, no `demo/walk` import; `demo/SettingsDemo.tsx` gives the walk's gate.
- [x] Import paths only: `ShopList.tsx`, `uikit/src/demo/joinsSettings.ts`, `uikit/src/demo/session.ts`.
- [x] Unit tests for `settings/shops.ts` (`factsOf`, `copyName`/`freeName`) and `shopRules.ts` (spine 0 refused);
      a render test for `OutLink` with and without a gate.
- [x] Door lines `ShopCard`, `ShopList`, `OutLink`, `shops`, `shopRules`, `useKept` in `src/polka/kitSettings.ts`
      only if `check-polka-tree.mjs`, `.dependency-cruiser.cjs` and `knip.json` need no edit; else KS3 carries them.
- **Done when:** `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green;
  `git grep -n -E "demo/|sample" uikit/src/settings/shops.ts uikit/src/settings/shopRules.ts uikit/src/settings/OutLink`
  finds no import of the demo or the sample; settings kit e2e (`kit-next-settings-*`, `kit-next-demo-settings`,
  `kit-next-widths`) pass, unedited except a spine-0 line per the rule above.
- **Browser check:** none beyond the settings kit e2e (prep: no pixel changes).

## Done note

Door lines left out: `src/polka/kitSettings.ts` holds exactly one line per `SETTINGS_MODULES` entry of
`scripts/check-polka-tree.mjs` (T1), so a new line needs that file (KD0's); KS3 carries `ShopCard`, `ShopList`,
`OutLink`, `shops`, `shopRules`, `useKept`. `demo/joinsSettings.ts` and `demo/session.ts` import only the sample
(`BUILT_IN`, `GENERIC_SHOP`, `SHOPS_AT_REST`, `ShopsStart`), which stays in `demo/shops.ts`: no path changed. No kit
spec types 0 into `Spine per page`: settings kit e2e (`kit-next-settings-*`, `kit-next-demo-settings`,
`kit-next-widths`, 262 tests) pass unedited.
