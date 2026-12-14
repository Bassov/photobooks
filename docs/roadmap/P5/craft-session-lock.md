# craft-session-lock

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-session-lock
Status: done

## Scope

- [ ] Step 4 of `openspec/changes/craft-session-state/tasks.md` (plan: that change's `design.md`; no change dir of its own). `src/editor/session/bookLockController.ts`: `heldBookLock` → `OpenBook.lock`, `blockedBookId` → `book-blocked`, `pendingRegrant*` → `access-required`, held in the session store; `externalBookLock` stays. `BookLockControllerHost` shrinks to its 9 P members plus `{ store, save, doc, activation }`; `clearLockedPlaceholderDocument` → `doc.resetOpenBookState` (f17). Behaviour-preserving (design Decision 4 verbatim rule).
- [ ] `src/editor/session/sessionState.ts`, `src/editor/session/sessionStore.ts`: the lock fields and the transitions the lock moves need.
- [ ] `src/editor/session/bookLockController.test.ts`: fakes read the store instead of host getters; assertions and case count unchanged.
- [ ] `src/editor/projectSession.ts`: the lock host builder passes the store + ports. Await order unchanged.
- **Done when:** `bookLockController.test.ts` same cases green; `sessionInvariants.test.ts`, `projectSession.phase.test.ts` green with no edits; `sessionState.test.ts`, `sessionStore.test.ts`, `libraryActivation.test.ts`, `projectSession.test.ts` green; `git grep -nE 'heldBookLock|blockedBookId|pendingRegrant'` on the controller and `projectSession.ts` shows no host get/set members; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; stryker-diff on the changed session files ≥ the repo threshold; the five e2e specs named in design.md's Test Plan pass locally; PR body: host member count, field → state mapping, new transitions, deviations.
- **Hard nos:** no edits to `libraryActivation.ts` or its tests, `bookStore.ts`, `openBookState.ts`, `src/polka/**`, `src/core/**`, `src/project/**`, `uikit/**`, `knip.json`, `.dependency-cruiser.cjs`, `scripts/check-polka-tree.mjs`; steps 5–7 are later items.
- **Browser check:** N/A (internal state refactor; covered by the five e2e specs).
- **Source:** Owner 2026-12-14 brief (craft-session-state step 4).
