# polka-kit-settings-ways

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-settings-ways
Status: done

## Scope

`[prep]` KS4 of `rd-prod-w7` (spec §3 KS4 row and the "Done for each" line under the table; §9; §11; "For the
orchestrator" (2); lane `kit-settings`), the last item of the kit-settings chain. No pixel changes: if the split
changes a pixel, the split is wrong, not the baseline. Off limits: other `uikit/src/settings/**` files (Shops: P44a
follows), any other `uikit/src/**` tree, `src/polka/settings/**`, `src/editor/hosting/**`, `.dependency-cruiser.cjs`,
`knip.json`, `uikit/scripts/qa.mjs`, e2e specs of other items.

- [x] New `uikit/src/settings/Hosting/KeysWayView.tsx`: the keys' column as `demo/HostingSection.tsx` draws it (form,
      foot, `Connect`, the failed block, the swap link), every value by props: `values`, `messages`, `outlined`,
      `phase`, `failed?: { head, reason }`, `swap?: () => void`, the callbacks.
- [x] New `uikit/src/settings/Hosting/SetupWayView.tsx`: the three steps as `demo/SetupWay.tsx` draws them: `step`,
      `checking`, `stop?`, `account?`, `first`, `domain`, `domains`, `lines`, `rows`, `at`, `reason?`, the five
      hrefs, `tokenRef`, the callbacks.
- [x] `demo/HostingSection.tsx` and `demo/SetupWay.tsx` become wrappers; `hostingCard` stays the demo's.
- [x] The rules of `SettingsDemo.css` these views use move to the views' own CSS files, no declaration changed.
- [x] Door lines in `src/polka/kitSettings.ts` (+ `kitSettings.test.ts`) for `KeysWayView`, `SetupWayView`; the
      matching `SETTINGS_MODULES` lines in `scripts/check-polka-tree.mjs`.
- **Browser check:** none beyond the kit e2e below (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green;
  `kitSettings.test.ts` resolves the new door lines.
- The kit's settings-hosting e2e (`kit-next-settings-{keys,connected,setup,setup-run,r53-forms,r53-values,page}`,
  `kit-next-demo-settings`) pass unedited; the kit's built `style.css` is byte-identical to the base build.

## Done note

- 57 tests of `kit-next-settings-{keys,connected,setup,setup-run,r53-forms,r53-values,page}` and
  `kit-next-demo-settings` pass unedited; `uikit:build` `style.css` is byte-identical to the base build
  (`demo/HostingSection.tsx` imports `FormFoot.css` where it imported `FormFoot`, which keeps the rules' order).
- CSS: no rule of `SettingsDemo.css` belongs to the views (it holds only the demo frame's `pk-set-host`,
  `pk-set-ask`); the views' classes live in `FormFoot.css`, `ReadRows.css`, `SetupSteps.css`, `KeyForm.css`, which
  the views import. Nothing moved.
- Props beyond the Spec's list (what the demo drew from outside): `ready`, `idOf`, `connectId`, `secretAtStart`,
  `onCancel` (keys); `waiting`, `site`, `firstWrong`, `addressRight`, `tokenAtStart`, `tokenChecked`,
  `tokenRight(token)`, `idOf` (steps). `account` is step 1's result line, `hrefs` holds the five links.
- Door: `KeysWayView` is opened (`kitSettings.ts`, `SETTINGS_MODULES`, door test count 17). `SetupWayView` is held
  back: its closure pulls `AddressField` (`id`) and `SetupSteps` (`Link` `isDisabled`), which fail the app's strict
  tsc (`exactOptionalPropertyTypes`), and both files are off limits here. With those two conditional spreads fixed,
  the item that opens it adds `settings/Hosting/SetupWayView` to `SETTINGS_MODULES`, its `export *` line and glob
  (count 18).
