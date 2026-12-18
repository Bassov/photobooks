# design-r105-kit-start-settings

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r105-kit-start-settings
Status: done

## Scope

- [ ] Round 105 M311: the kit carries the M297 decision (rd-prod-w7 p1): while no library folder is chosen, Start's
      "…" `Settings` row is off (`StartBar`'s `off`, `aria-disabled="true"`, `--ink-3` rgb(142, 146, 139)), with no
      toast; a press opens nothing, the arrows skip it. Once a folder is chosen the row is on; in `#/demo` it opens
      Settings. Prod (`src/polka/**`, #1349) is the reference and is not edited.
- Every kit caller of Start's "…" follows the folder state; the PR body lists each as fixed or left out with a
  reason. Code: `uikit/src/start/demo/**` and its unit test, `e2e/kit-next-start-settings-off.spec.ts`. Lanes off
  limits: `src/**`, `uikit/src/book/SpreadOnTable/**`, `uikit/src/settings/demo/hosting.ts`, `uikit/scripts/qa.mjs`,
  `uikit/src/kit/pages.json`, `uikit/src/features/pages.tsx`.
- **Done when:** on `#/full/open-save-project?scenario=First run` and on `#/demo` First run the row is
  `aria-disabled="true"`, its label painted rgb(142, 146, 139), a press opens nothing; after `Choose the library
folder…` the row is on and in the demo opens Settings. typecheck, deps, knip, lint, `pnpm uikit:build`,
  `pnpm test:e2e:changed:quiet` green.
- **Browser check:** `/uikit/#/full/open-save-project?scenario=First%20run`: "…" shows `Settings` grey, a press does
  nothing; `Choose the library folder…`, then "…": `Settings` in ink.
