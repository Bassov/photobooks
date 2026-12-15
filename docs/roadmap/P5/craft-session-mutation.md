# craft-session-mutation

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-session-mutation
Status: done

## Scope

- [x] Step 7 of `openspec/changes/craft-session-state/tasks.md` (plan: that change's `design.md`; no change dir of its own). Remove `src/editor/projectSession.ts` from `quality/gates.json` `mutation.temporaryExcludes`, `stryker.config.mjs` and `stryker.mutate.md` (stricter only).
- [x] `src/editor/projectSession.test.ts`: public-API cases that kill the surviving mutants; no `// Stryker disable` added. `src/editor/projectSession.ts` only to delete dead code a survivor points at (behaviour unchanged). If `exposeProjectSessionTestApi` holds most survivors, move it out the way review-f18b-test-hooks-off-prod-path did.
- [x] Close `docs/backlog/project-session-mutation.md`; archive `openspec/changes/craft-session-state/`.
- **Done when:** `git grep -n projectSession quality/gates.json stryker.config.mjs stryker.mutate.md` is empty; a Stryker run scoped to `projectSession.ts` scores ≥ the repo threshold (killed / survived / NoCoverage in the PR body); CI stryker-diff green; `projectSession.test.ts` (case count before → after in the PR body), `projectSession.phase.test.ts`, `sessionInvariants.test.ts`, `sessionState.test.ts`, `sessionStore.test.ts`, `bookLockController.test.ts`, `libraryActivation.test.ts` green; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; the five e2e specs of design.md's Test Plan pass locally if `projectSession.ts` changed.
- **Hard nos:** no edits to `src/editor/session/**`, `src/editor/bookStore.ts`, `src/polka/**`, `src/core/**`, `src/shelf/**`, `src/site/**`, `uikit/**`, `knip.json`, `.dependency-cruiser.cjs`, `scripts/check-polka-tree.mjs`, `package.json`, the lockfile.
- **Browser check:** N/A (mutation gate + unit tests; no UI change).
- **Source:** Owner 2026-12-15 brief (craft-session-state step 7).
