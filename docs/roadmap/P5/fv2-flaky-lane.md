# fv2-flaky-lane

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-flaky-lane
Status: done

## Scope

- [ ] Quarantine lane (factory plan v2, FV2-6, repo side): a spec listed in `quality/gates.json` `e2e.flakySpecs`
      (a proven flake filed by the flaky journal) no longer blocks PRs. `e2e-flaky` still runs it; its failure does
      not fail `integration` (report only), and the job writes a per-spec pass/fail table to the step summary from
      `test-results/e2e-flaky-results.json`.
- [ ] No retry counts as a fix: `playwright.flakyRetries` 2 → 0; a pass on retry is a failed run in the table.
- [ ] Exception: a PR that edits a quarantined spec's own file runs that spec blocking (repeat-each = burn-in count)
      and `integration` requires it green.
- Out: `flakySpecs` stays empty; no rig PR (burn-in exclusion and `loadFlakySpecPaths` stay in
  `@albasov/ts-agent-rig`); `src/**`, `uikit/**`, `e2e/**` specs, `eslint.config.js`, `package.json` untouched.
- **Done when:** a unit test of the gate logic shows a fake failing `flakySpecs` entry leaves `integration` green
  and the same spec edited in the PR blocks it; `flakyRetries` is 0; the summary shows per-spec pass/fail; lint,
  typecheck, knip green.
- **Browser check:** N/A (CI workflow and gate config only, no UI change).
