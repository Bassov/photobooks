# polka-kit-settings-library-site

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-settings-library-site
Status: done

## Scope

`[prep]` KS1 of `rd-prod-w7` (spec §1, §3 KS1 row and door rule, §9 lane `kit-settings`, §11 prop lists): the
Library and Site sections as views by props. No pixel changes: the kit draws exactly what it draws today. Only
`uikit/src/settings/**` (+ `src/polka/kitSettings.ts` if the door needs no gate edit). Off limits:
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `uikit/src/finish/**`,
`uikit/src/book/**`, `uikit/src/shelf/**`, `src/polka/screens/**`, `src/polka/editor/**`, `src/core/**`,
`src/editor/**`. No kit e2e edited.

- [x] `uikit/src/settings/words.ts`: `SECTIONS`, `Section`, `LEAD`, `BAR`, `PICK`, `LIB` without `cache.value`,
      `SITE` without the three sample `value`s, `SiteValues`; `demo/words.ts` keeps the sample's values and builds
      its `LIB`, `SITE` from it.
- [x] `settings/Library/LibraryRows.tsx`: the column as `LibrarySection` draws it, props `{ name, place?, books:
number | null, access, cache: string | null, onChange, onAllow }` (no `place` → the name's line alone; `null`
      → `ReadPending`); `LibrarySection.css` moves with the view.
- [x] `settings/Site/SiteFields.tsx`: the column as `SiteSection` draws it, `{ values, onKeep(patch), typing?,
titleMax?, authorMax? }`.
- [x] `demo/LibrarySection.tsx`, `demo/SiteSection.tsx` become wrappers (sample folder, `READING_MS` clock);
      `settings/useKept.ts` moved from `demo/` (re-export stays); `demo/state.ts` import path.
- [x] Unit tests for `settings/words.ts` and a render test per view.
- [x] Door lines in `src/polka/kitSettings.ts` only if `check-polka-tree.mjs`, `.dependency-cruiser.cjs` and
      `knip.json` need no edit; else KS2 carries them.
- **Done when:** `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green;
  `git grep -n -E "demo/|sample" uikit/src/settings/words.ts uikit/src/settings/Library uikit/src/settings/Site`
  finds no import of the demo or the sample; settings kit e2e (`git grep -l kit-next-settings e2e/`) pass unedited.
- **Browser check:** none beyond the settings kit e2e (prep: no pixel changes).

## Done note

Door lines left out: `src/polka/kitSettings.ts` holds exactly one line per `SETTINGS_MODULES` entry of
`scripts/check-polka-tree.mjs` (T1), so new lines would need that file (KH0's); KS2 carries them. Settings kit e2e
(`kit-next-widths`, 177 tests; `kit-next-settings-{library-site,change-folder,page,r53-forms}`, 23 tests) pass
unedited.
