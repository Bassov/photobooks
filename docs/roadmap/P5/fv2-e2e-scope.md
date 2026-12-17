# fv2-e2e-scope

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item fv2-e2e-scope
Status: done

Factory v2 option Г (Owner 2026-12-16): a PR's `integration` e2e runs only the specs its diff touches; the full e2e runs on `main` by schedule. Gate change.

## Scope

- [x] `integration` e2e on a PR runs the specs the diff changed plus the specs `scripts/e2e-related.mjs` relates to the changed `src/` / `uikit/src` hunks (no cap); shard count scales with the selection; an empty selection still runs one green `e2e (1/1)` shard.
- [x] A diff that touches shared ground (Playwright / Vite / TS config, package.json / lockfile, e2e support files, global CSS / tokens, app entries, the workflow and e2e scripts) runs the full suite.
- [x] Push to `main`, a daily `schedule` and `workflow_dispatch` run the full sharded e2e.
- [x] One docs line names where the full suite runs.
- **Browser check:** N/A (CI only).

## Done when

- PR body: selection on this PR and on a src-only, a uikit-only and a docs-only merged PR (specs selected / total); docs-only selects 0 and the check is green.
- A unit test: a shared-ground file in the diff selects the full suite.
- One green `workflow_dispatch` run of `integration` on the branch, linked in the PR body.

## Done

New job `e2e-scope` in `integration.yml` (`node scripts/e2e-related.mjs --scope`) feeds the `e2e (i/N)` matrix; `schedule` (daily 03:17 UTC) and `workflow_dispatch` run the full suite in `integration` itself (GitHub dispatches only workflows already on the default branch). Docs line: `docs/roadmap/RULES.md`.
