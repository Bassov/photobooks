# Tasks: craft-session-state

Each step is one item the orchestrator briefs on its own: one branch, one PR, behaviour-preserving, ≤6 files (tests count). Shape and member table: `design.md`. All steps keep the verbatim rule (design Decision 4). The step-1 suites must stay green with no edits. Each step runs the five e2e specs named in design.md (Touch-set & Test Plan).

## Implementation

- [ ] 1. **Safety net: phase tuples + invariants.** Record today's behaviour before anything moves.
  - Files: `src/editor/session/sessionInvariants.ts` (new: `checkSessionInvariants(snapshot)`, pure), `src/editor/session/sessionInvariants.test.ts` (new), `src/editor/projectSession.phase.test.ts` (new: table-driven per public entry and failure branch, asserts the snapshot tuple after each call; PBT on random public-call sequences over memory fakes asserts the invariants).
  - Test: the two new suites; `stryker:diff` on `sessionInvariants.ts` ≥ diff threshold. No product edit.
  - Depends: none.
- [ ] 2. **Pure `EditorSessionState` + one set of shared types.**
  - Files: `src/editor/session/sessionState.ts` (new: union, `BoundLibrary`, `OpenBook`, `SessionUi`, the transitions from design.md, `toSnapshot`), `src/editor/session/sessionState.test.ts` (new: one case per transition row; PBT that `toSnapshot` of any reachable state passes `checkSessionInvariants`), `src/editor/session/libraryActivation.ts`, `src/editor/session/bookLockController.ts`, `src/editor/projectSession.ts` (the last three import `AccessPhase` / `ProjectSessionSurface` / `ProjectSessionStatus` from `sessionState.ts` instead of declaring their own; nothing else changes).
  - Test: `sessionState.test.ts`; existing suites unchanged; `stryker:diff` on `sessionState.ts`.
  - Depends: 1. If a step-1 tuple does not fit the union, change the union here.
- [ ] 3. **Store behind the unchanged hosts.** `projectSession.ts` replaces the phase `let`s (`storage`, `libraryId`, `bookId`, `accessPhase`, `surface`, `restorePending`, `libraryLabel`, `libraryMissing`, `status`, `homeError`, `actionBusy`, `preferredLibraryId`, `recentsRevision`) with one `sessionStore`. Both host builders' get/set members delegate to the store. Neither interface changes.
  - Files: `src/editor/session/sessionStore.ts` (new: current value, `apply`, `busy`, `subscribe`, snapshot cache, the effects for persisting ids, binding library storage and looking up the label), `src/editor/session/sessionStore.test.ts` (new), `src/editor/projectSession.ts`.
  - Test: `sessionStore.test.ts` (effects fire once per transition; emits only on a changed snapshot); `libraryActivation.test.ts`, `bookLockController.test.ts`, `projectSession.test.ts` and the step-1 suites stay green with no edits.
  - Depends: 2.
- [ ] 4. **Lock controller on store + ports.** `heldBookLock` → `OpenBook.lock`, `blockedBookId` → `book-blocked`, `pendingRegrant*` → `access-required`; `externalBookLock` stays. `BookLockControllerHost` shrinks to its 9 P members plus `{ store, save, doc, activation }`. `clearLockedPlaceholderDocument` → `doc.resetOpenBookState` (f17).
  - Files: `src/editor/session/bookLockController.ts`, `src/editor/session/bookLockController.test.ts` (fakes read the store instead of host getters; assertions unchanged), `src/editor/session/sessionState.ts`, `src/editor/session/sessionStore.ts`, `src/editor/projectSession.ts`.
  - Test: `bookLockController.test.ts` (same cases); step-1 suites; `stryker:diff` on `bookLockController.ts`.
  - Depends: 3; review-f17-book-session-reset merged.
- [ ] 5. **Library activation on store + ports.** `LibraryActivationHost` (51) shrinks to its 16 P members plus `{ store, save, doc, locks }`. The 18 S members become transitions. The 4 H members become imports. `emit` / `persistIds` / `clearPersistedIdKeys` become store effects. **Uses `resetOpenBookState()`** for the book-reset sequences in `releaseOpenBookForNewLibrary`, the `bindLibrary` / `openBookFromHome` rollbacks, `clearStaleRestoreState` and `keepMissingLibrary`. Await order is unchanged.
  - Files: `src/editor/session/libraryActivation.ts`, `src/editor/session/libraryActivation.test.ts` (mechanical: one `createTestDeps()` replaces the host fake; same cases), `src/editor/session/libraryActivation.test-helpers.ts` (new: memory deps), `src/editor/session/sessionState.ts`, `src/editor/session/sessionStore.ts`, `src/editor/projectSession.ts`.
  - Test: `libraryActivation.test.ts` (case count unchanged or higher); step-1 suites; `stryker:diff` on `libraryActivation.ts`.
  - Depends: 4.
- [ ] 6. **`projectSession.ts`'s own paths on transitions.** `leaveEditorForLibrary`, `createBookInLibrary`, `deleteBookInLibrary`, `startSessionEditor`, `openSessionOnlyBook`, `enterUnsupportedSurface` and the `*ForTests` seams move onto transitions. **Uses `resetOpenBookState()`** in `leaveEditorForLibrary` and `createBookInLibrary`. `resetProjectSessionForTests` becomes `store.reset()` plus the controller rebuild. Both `build*Host` functions are deleted.
  - Files: `src/editor/projectSession.ts`, `src/editor/projectSession.test.ts`, `src/editor/session/sessionState.ts`, `src/editor/session/sessionStore.ts`, `src/editor/session/sessionState.test.ts`.
  - Test: `projectSession.test.ts` and step-1 suites green; no `let` left in `projectSession.ts` for the fields in step 3.
  - Depends: 5.
- [ ] 7. **Lift the mutation exclude.** Remove `src/editor/projectSession.ts` from `quality/gates.json` `mutation.temporaryExcludes`, `stryker.config.mjs:26` and `stryker.mutate.md:14` (stricter). Kill survivors with public-API tests. Close `docs/backlog/project-session-mutation.md`. Archive this change dir.
  - Files: `quality/gates.json`, `stryker.config.mjs`, `stryker.mutate.md`, `src/editor/projectSession.ts`, `src/editor/projectSession.test.ts`, `docs/backlog/project-session-mutation.md`.
  - Test: `stryker:diff` over `projectSession.ts` ≥ diff threshold (score in PR body). If the test API (`exposeProjectSessionTestApi`) holds most survivors, move it out under review-f18b-test-hooks-off-prod-path instead of adding a disable.
  - Depends: 6.

## Manual test scenarios

N/A: design-only change; no UI or product behaviour changes. The steps are behaviour-preserving and covered by unit + e2e, per step.
