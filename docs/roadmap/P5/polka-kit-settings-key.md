# polka-kit-settings-key

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-settings-key
Status: done

## Scope

`[prep]` KS3 of `rd-prod-w7` (spec §3 KS3 row and the "Done for each" line under the table; §9; §11; "For the
orchestrator" (2); lane `kit-settings`). No pixel changes: if the split changes a pixel, the split is wrong, not the
baseline. KS4 (the ways' views) is the next item. Off limits: `uikit/src/settings/**` Shops/Site/Library files,
`uikit/src/settings/demo/{HostingSection,SetupWay}.tsx` beyond import paths and the call lines of the parts whose
props this item adds, any other `uikit/src/**` tree, `src/polka/settings/**`, `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`, e2e specs of other items.

- [x] New `uikit/src/settings/hosting.ts`: from `demo/hosting.ts` the types (`Why`, `WHYS`, `KeyField`, `KEY_FIELDS`,
      `KeyValues`, `HostPhase`, `SetupStop`, `SETUP_STOPS`, `RunRow`), the words `HOST`, `SETUP`, `FORMAT` with nothing
      of the sample in them, and as functions what names the sample today: `why(bucket)` (the six reasons),
      `runRows(site, bucket)`, `corsOf(origin)`, `checkedWords(when)`, `setUpWords(when)`, `failedAt(when)`,
      `accountWords(name)`; plus the two sentences the Spec's list missed (the setup token's name, the domain
      waiting for nameservers) as functions of their value.
- [x] `demo/hosting.ts` keeps `useHosting`, the sample values, the clocks, `tokenRight`, `firstRight`, `siteOf`,
      `bucketOf`, and builds its constants (`WHY`, `CORS`, `SETUP`, `runRows(site)`) from these.
- [x] `HelpCard.tsx` takes `cors: string`; `KeptKey.tsx` takes `bucket`, `checked` (when the kept key was last checked
      or set up) and `tokenName` by props; `KeyForm.tsx` an import path only; `KeyState.tsx` unedited. Their one demo
      caller (`demo/HostingSection.tsx`) passes the sample's values.
- [x] What the app's `exactOptionalPropertyTypes` refuses in the parts' closure is typed away with no change of
      behaviour: `KeptKey` (`failed`), `KeyForm` (`defaultValue`), `OutLink` (`onClick`, `id`, `isDisabled`).
- [x] The five parts pass the app's strict `tsc` and T6 as door lines `HelpCard`, `KeptKey`, `KeyForm`, `KeyState`,
      `hosting` (proved with the lines in `src/polka/kitSettings.ts`, its test and T1's `SETTINGS_MODULES`). The
      lines are held back: T1 needs the five `SETTINGS_MODULES` entries in `scripts/check-polka-tree.mjs`, off limits
      while #1211 is open; the PR body names the lines for the item that opens the door.
- **Browser check:** none beyond the kit e2e below (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- With the five door lines in (held back, see Scope) `kitSettings.test.ts` resolves them and `pnpm typecheck`,
  `pnpm check:polka-tree` stay green; a unit test pins the functions of `settings/hosting.ts`
  to the sentences the demo drew before.
- The kit's settings-hosting e2e (`e2e/kit-next-settings-keys.spec.ts`, `kit-next-settings-connected.spec.ts`,
  `kit-next-settings-setup-run.spec.ts` and the other `kit-next-settings-*` / `kit-next-demo-settings` specs that
  reach Hosting) pass unedited.

## Done note

- 49 tests of `kit-next-settings-{keys,connected,setup,setup-run,r53-forms,r53-values}` and `kit-next-demo-settings`
  pass unedited; `hosting.test.ts` pins every function to the demo's old sentences.
- `KeptKey`'s `checked` is one time for its three sentences: the demo's `checkedWhen` gives `a minute ago` on the
  fresh page and after a failed re-check, else `today at 14:02`. The demo passes the sample's bucket
  (`thailand-books`) as before, also on the fresh page.
- Door lines for the item that opens them (after #1211): `scripts/check-polka-tree.mjs` `SETTINGS_MODULES` +=
  `settings/HelpCard/HelpCard`, `settings/KeptKey/KeptKey`, `settings/KeyForm/KeyForm`, `settings/KeyState/KeyState`,
  `settings/hosting`; the same five `export * from` lines in `src/polka/kitSettings.ts`, and five globs in
  `kitSettings.test.ts` (count 17). With them in: `pnpm typecheck` 0 errors, `check:polka-tree` OK, door test green.
