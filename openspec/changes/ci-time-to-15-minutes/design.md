## Decisions

1. `checks.yml` runs three jobs side by side: `fast` (`check:fast --skip-unit` + `check:integrity`), `unit` (`test:coverage` + Codecov + coverage section), `build` (`format:check`, `build`, dist asserts, `audit:ci`). Same commands as before, none dropped. The required name `checks` is a last job with `needs: [fast, unit, build]`, `if: always()`, which passes only when all three results are `success` (failed, skipped or cancelled → red).
2. Unit tests: Vitest `projects` in `vite.config.ts`: `node` (plain environment) and `dom` (happy-dom). The split is computed at config load by `scripts/vitest-environments.mjs`: a file goes to `node` unless it is `.tsx`, names a DOM/browser API in its own text, or is in `DOM_BY_IMPORT` (files measured to reach the DOM through imports). No test file changes. Stryker's vitest runner walks `ctx.projects`, so it keeps working.
3. tsgo / Oxlint: measured from `pnpm dlx`; adoption needs a dependency (`package.json` is another lane) → Follow-ups.

## Touch-set & Test Plan

| File                                   | Why                                                                                |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| `.github/workflows/checks.yml`         | gate config: the parallel parts + aggregate `checks`                               |
| `vite.config.ts`                       | gate config: Vitest `node` / `dom` projects (coverage thresholds unchanged)        |
| `tsconfig.node.json`                   | gate config: `allowJs`, so `vite.config.ts` types the `.mjs` helper from its JSDoc |
| `scripts/vitest-environments.mjs`      | the file split                                                                     |
| `scripts/vitest-environments.test.mjs` | unit tests of the split                                                            |

- Reuse: rig `setup-node-pnpm`, `report-section-pack`, `ci-report-comment` at @v0.2.27.
- Tests: unit tests for `needsDom` / `suiteFiles` / `nodeTestFiles`; a draft PR shows that a failing unit test, a type error, a lint error and a format error each turn `checks` red.
