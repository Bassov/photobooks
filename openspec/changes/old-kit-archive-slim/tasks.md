## Implementation

- [x] 1. Delete `e2e/fixtures/kit-archive-src/**` and the lines naming it in `eslint.config.js`, `knip.json`, `.prettierignore`, `tsconfig.e2e.json`; `uikit/scripts/shots.mjs` no longer reads it. (commit 26f680d6; `git grep kit-archive-src` finds only this change's own artifacts; `pnpm check:fast` green)
- [x] 2. Delete the 53 old-kit-only specs and the fixtures only they import; `scripts/e2e-related.test.mjs` uses an inline sample spec. (`pnpm check:fast` green: knip, typecheck, unit)
- [x] 3. `e2e/kit-archive.spec.ts`: the kit's `#/archive` links to the archive, it opens and draws, its pages switch, no console errors. (test `f`, 6/6 green; `scripts/kit-archive.test.mjs` 60/60 green)

## Manual test scenarios

1. Open `/uikit/#/archive`, follow the link: the old kit opens, its pages switch.
   OK: on the built site (`pnpm build && pnpm preview`, Chromium 1440×900, `e2e/kit-archive.spec.ts` test `f`) the door opens `/uikit/archive/index.html#/` in a new tab, h1 "UI kit" is painted, `#/guide` and `#/feature/personal-site` switch (canvas paints >8 colours), no console error, no response ≥ 400. No UI changes in this diff, so no `ui-review`.
