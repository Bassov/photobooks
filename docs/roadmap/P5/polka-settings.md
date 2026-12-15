# polka-settings

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-settings
Status: done

## Scope

P43a of `rd-prod-w7` (spec §2 R1–R4, §5 P43a: content, kit/product table, Musts L1–L9; §9 lane table; §11). Lane
`settings`, after KS1 (#1176), P09a (#1174) and KD0 (#1186). UI ref `uikit#/feature/site-settings`. D8 override
(Owner 2026-12-05): no interface size; Must L8 (saved size 150 %) does not apply. D9: book-page faces stay Inter,
Lora. Off limits: `src/polka/start/**`, `src/polka/screens/**`, `src/polka/editor/**`, `src/polka/finish/**`,
`uikit/**`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `src/editor/session/**`,
`src/editor/projectSession.ts`, `src/shelf/**`, `src/core/**`, `src/render/**`. Lane change (orch RESUME 1): this
item may edit `scripts/check-polka-tree.mjs` (`SETTINGS_MODULES` only) and `src/polka/kitSettings.ts` (door lines
only) to open `settings/Library/LibraryRows`, `settings/SectionList/SectionList`, `settings/SettingsPage/SettingsPage`,
`settings/words`.

- [x] Door: the four kit parts above open in `src/polka/kitSettings.ts` and `SETTINGS_MODULES`, in that order.
- [x] `src/polka/settings/settingsStore.ts` (`open(section?, back)`, `close()`, `pick(section)`; the section last
      picked holds while the tab lives), `settings/SettingsScreen.tsx` (kit `SettingsBar`, `SettingsPage`,
      `SectionList`, `SectionSelect`), `settings/sections.ts` (slots `sections/Library.tsx` and stand-ins
      `sections/{Site,Shops,Hosting}.tsx` exporting `null`; a `null` section is not listed),
      `settings/libraryModel.ts`, `settings/settingsTestApi.ts` (behind the session test-API guard), unit tests.
- [x] One edit of `src/polka/PolkaApp.tsx` (+ its test): Settings is drawn over the standing screen, which stays
      mounted, `inert` and hidden; only `unsupported` closes Settings.
- [x] Library section: LS01 (name, books, access ok, cache), LS04 (reading marks), LS02 (`permission-required` →
      `ask`, `Allow access` → regrant), LS03 (`libraryMissing` → `lost`, unit test only: no seam outside the
      session lane), LS05 (`Change folder…` → `ChangeFolderDialog` → change; toast `library-changed` with
      `Switch back`), LS09 (Back reads `Books` from Start), LS10–LS12 (the kit's forms at 1024, 900, 480).
- [x] The "…" menu's `Settings` row stays off (P43c); e2e opens Settings through the test API.
- [x] `e2e/polka-settings.spec.ts`: Musts L1–L7, L9 against `/uikit/#/full/site-settings?scenario=<name>&still=1`
      (the kit's scenario names).
- **Browser check:** `?ui=polka`, open Settings through the test API: the Library section matches the kit page;
  Back and Esc return to the screen as left.

## Done when

- L1–L7, L9 pinned in `e2e/polka-settings.spec.ts` and green; `pnpm typecheck`, `pnpm deps`, `pnpm knip`,
  `pnpm check:polka-tree` green; the PolkaApp test covers the Settings route.
