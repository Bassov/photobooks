# ci-e2e-coverage-kit

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item ci-e2e-coverage-kit
Status: done

## Scope

Kind: cfix. PR #1359 (uikit only) ran two scoped `e2e/kit-*` specs, both green; `integration.yml` "Merge e2e coverage" then failed on `test -s coverage-e2e/lcov.info` (run 50349067447): kit specs cover no instrumented product source, so the lcov file is empty. Possible since #1325 (fv2-e2e-scope, scoped PR e2e). Deterministic.

- [x] An empty e2e lcov from a PR scope whose every spec is `e2e/kit-*` is not a failure: the Codecov upload is skipped, the e2e report outcome stays success
- [x] An empty lcov on any other scope (a product spec in scope, the full suite on main / schedule / dispatch) still fails the step
- [x] Every caller of the pattern (`git grep -n "lcov.info\|coverage:e2e" .github scripts package.json`) fixed or listed in the PR body
- **Browser check:** none (CI workflow only)
- **Done when:** the PR body shows evidence for both cases (kit-only scope passes, empty coverage on a product scope fails); this PR's own `integration` check is green
- **Hard nos:** no edits under `src/**`, `uikit/**`, `e2e/**`, `quality/rules-inventory.json`, `quality/budgets.json`, rule text files; no rig (`@albasov/ts-agent-rig`) change

## Done

- `scripts/e2e-coverage-gate.mjs` replaces `test -s coverage-e2e/lcov.info` in "Merge e2e coverage": an empty lcov passes (with `upload=false`, Codecov skipped) only when `full != true` and every e2e-scope filter is `/e2e/kit-<file>`; a product spec in scope or the full suite still exits 1. "E2E report outcome" accepts the coverage step's success with `upload=false`. Other callers: `checks.yml:116` is unit `coverage/lcov.info` (unaffected); `package.json` `coverage:e2e` only merges.
