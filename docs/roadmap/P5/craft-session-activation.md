# craft-session-activation

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-session-activation
Status: done

## Scope

- [ ] Step 5 of `openspec/changes/craft-session-state/tasks.md` (plan: that change's `design.md`; no change dir of its own). `src/editor/session/libraryActivation.ts`: `LibraryActivationHost` (51) shrinks to its P members plus `{ store, save, doc, locks }`; the S members become store writes / transitions, the H members imports; `emit` / `persistIds` / `clearPersistedIdKeys` become store effects. Book resets go through `doc.resetOpenBookState()` (f17). Behaviour-preserving (design Decision 4 verbatim rule); await order unchanged.
- [ ] `src/editor/session/sessionState.ts`, `src/editor/session/sessionStore.ts`: the transitions and store members the moves need.
- [ ] `src/editor/session/libraryActivation.test.ts`: one `createTestDeps()` (`libraryActivation.test-helpers.ts`, new) replaces the host fake; case count unchanged or higher.
- [ ] `src/editor/projectSession.ts`: the activation host builder passes the store + ports.
- **Done when:** `libraryActivation.test.ts` green (case count before → after in the PR body); `sessionInvariants.test.ts`, `projectSession.phase.test.ts` green with no edits; `sessionState.test.ts`, `sessionStore.test.ts`, `bookLockController.test.ts`, `projectSession.test.ts` green; host member count and member → transition/effect/import mapping in the PR body; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; stryker-diff on the changed session files ≥ the repo threshold; the five e2e specs named in design.md's Test Plan pass locally.
- **Hard nos:** no edits to `bookLockController.ts` or its tests, `bookStore.ts`, `openBookState.ts`, `src/polka/**`, `src/render/**`, `src/shelf/**`, `uikit/**`, `knip.json`, `.dependency-cruiser.cjs`, `scripts/check-polka-tree.mjs`; steps 6–7 are later items.
- **Browser check:** N/A (internal state refactor; covered by the five e2e specs).
- **Source:** Owner 2026-12-15 brief (craft-session-state step 5).
