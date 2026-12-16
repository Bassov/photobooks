# process-e2e-related-names

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item process-e2e-related-names
Status: done

## Scope

Process P-20261216-0345-1. `scripts/e2e-related.mjs` (the B step's related specs) matched only `data-testid`
values in the diff's hunks and selected 0 specs in 217 of 227 worker runs (2026-12-10..16): polka specs find
elements by role / accessible name, labels and `.pk-*` / `.po-*` classes. #1247 and #1201 broke untouched specs
only in CI.

- [ ] `scripts/e2e-related.mjs`: besides test ids, read from hunk lines (added, removed, context) accessible names
      and texts (aria-label / title / name / label / placeholder / alt values, JSX text, the diff's own unit-test
      lookups; ≥4 chars, not paths) and CSS classes (className strings, quoted and `.css` selectors); match spec
      `name:` / `hasText:` / `getByText|Label|Title|Placeholder|AltText` literals and `.class` selectors; rank by
      matches, keep `E2E_RELATED_MAX` (12) and the flaky / changed skip; print why (`name:Save PDF`,
      `class:pk-sample`, `area:polka/finish`). `src/<a>/<b>/` diffs add the area's specs (`e2e/<a>-<b>*.spec.ts`,
      specs reaching `e2e/fixtures/<a><B>.ts`).
- [ ] `scripts/e2e-related.test.mjs`: a case per new signal; `--range` replays of the #1247 and #1201 diffs.
- **Browser check:** none (local tooling only).

## Done when

- `--list --range` selects polka-finish-sheet + polka-finish-show for #1247 (aae5cf1) and in-app-publish or
  csp-connect for #1201 (b3381b6); outputs in the PR body.
- Replay of the last 20 merged src/ PRs: ≥60% select ≥1 spec, median ≤8, B p50 ≤6 min at --workers=1; table in
  the PR body.
- Existing test-id cases unchanged and green.
