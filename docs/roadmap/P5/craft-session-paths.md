# craft-session-paths

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-session-paths
Status: done

## Scope

- [x] Step 6 of `openspec/changes/craft-session-state/tasks.md` (plan: that change's `design.md`; no change dir of its own). `src/editor/projectSession.ts`: `leaveEditorForLibrary`, `createBookInLibrary`, `deleteBookInLibrary`, `startSessionEditor`, `openSessionOnlyBook`, `enterUnsupportedSurface` and the `*ForTests` seams write the store through named transitions. `leaveEditorForLibrary` and `createBookInLibrary` reset the book through `doc.resetOpenBookState()` (f17). `resetProjectSessionForTests` becomes `store.reset()` plus the controller rebuild. Both `build*Host` functions are deleted. Behaviour-preserving (design Decision 4 verbatim rule); await order unchanged.
- [x] `src/editor/session/sessionState.ts`, `src/editor/session/sessionStore.ts`, `src/editor/session/sessionState.test.ts`: the transitions and store members the moves need, one test case per new transition.
- [x] `src/editor/projectSession.test.ts`: mechanical changes only; case count unchanged or higher.
- **Done when:** `projectSession.test.ts` green (case count before → after in the PR body); `sessionInvariants.test.ts`, `projectSession.phase.test.ts` green with no edits; `sessionState.test.ts`, `sessionStore.test.ts`, `bookLockController.test.ts`, `libraryActivation.test.ts` green; no `let` in `projectSession.ts` for the step-3 fields and `git grep -n "build.*Host" src/editor/projectSession.ts` empty; the 2 reset sites call `resetOpenBookState()`; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; stryker-diff on the changed session files ≥ the repo threshold; the five e2e specs named in design.md's Test Plan pass locally.
- **Hard nos:** no edits to `libraryActivation.ts`, `bookLockController.ts` or their tests, `bookStore.ts`, `openBookState.ts`, `quality/gates.json`, `stryker.config.mjs`, `stryker.mutate.md`, `src/polka/**`, `src/core/**`, `src/shelf/**`, `uikit/**`, `knip.json`, `.dependency-cruiser.cjs`, `scripts/check-polka-tree.mjs`; step 7 is a later item.
- **Browser check:** N/A (internal state refactor; covered by the five e2e specs).
- **Source:** Owner 2026-12-15 brief (craft-session-state step 6).
