# craft-session-invariants

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-session-invariants
Status: done

Step 1 of `openspec/changes/craft-session-state/tasks.md`: record today's session behaviour before craft-session-state moves its state. Plan of record: `openspec/changes/craft-session-state/design.md` (snapshot tuple, invariants, `## Touch-set & Test Plan`). Lite: new test-side files only, no product edit, no spec delta (the delta belongs to craft-session-state).

## Scope

- [x] `src/editor/session/testing/sessionInvariants.ts` (new): pure `checkSessionInvariants(snapshot)`. Under `testing/` (not beside `session/`) so knip's production pass skips a test-only module without a `knip.json` edit; Stryker still mutates it (only `src/core/testing/**` is excluded there).
- [x] `src/editor/session/testing/sessionInvariants.test.ts` (new).
- [x] `src/editor/projectSession.phase.test.ts` (new): table-driven per public entry and failure branch, asserts the snapshot tuple after each call; PBT (fast-check) on random public-call sequences over memory fakes asserts the invariants.

## Done when

- The two new suites pass; every public entry of `projectSession.ts` and each failure branch named in design.md (picker cancel, permission denied, locked elsewhere, flush error, folder missing) has a row; PBT runs ≥100 sequences.
- No existing file changes (except this item file / its index line); existing suites green with no edits.
- `stryker:diff` on `sessionInvariants.ts` ≥ the repo threshold.
- PR body: the list of entries/branches covered, and any tuple that does not fit design.md's union.

## Hard nos

- No edit to `src/editor/projectSession.ts`, `src/editor/bookStore.ts`, `src/editor/session/openBookState.ts`, `src/editor/bookStore.test.ts`, `src/polka/**`, `uikit/**`, `knip.json`, `.dependency-cruiser.cjs`.

- **Browser check:** none (unit-only safety net; no UI change).
