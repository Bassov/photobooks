## Proposal

Roadmap: `docs/roadmap/P5/rd-settings-setup.md` (scope / Done when / Browser check SoT). Kit only, `uikit/next/`.

### Scope out

- Step 3 (the run), the fresh connected page, the links between the two ways (T9 `rd-settings-setup-run`): `Set up hosting` stands but does not run yet.
- `uikit/src/**`, `src/**`, `pages/rd-settings.ts`; no Interface size (D8).

### Delta / Risk

- e2e locks: HS01 empty (Continue off), HS06 happy (step 2 207.48, fields 132 / 236), interaction (Continue → step 2, Change empties the token, stops' `Check again`). No scrollport change.
- Building `settings-hosting-setup` moves two not-built pins: `kit-next-pages.spec.ts` stand-in → `missing-files`; `kit-next-settings-page.spec.ts` four pages built.
