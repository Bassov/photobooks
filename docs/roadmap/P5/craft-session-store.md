# craft-session-store

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-session-store
Status: done

## Scope

- [ ] Step 3 of `openspec/changes/craft-session-state/tasks.md` (plan: that change's `design.md`; no change dir of its own). New `src/editor/session/sessionStore.ts`: current value, `apply`, `busy`, `subscribe`, snapshot cache, and the effects for persisting ids, binding library storage and looking up the label. Behaviour-preserving (design Decision 4 verbatim rule).
- [ ] `src/editor/session/sessionStore.test.ts`: effects fire once per write; emits only on a changed snapshot.
- [ ] `src/editor/projectSession.ts`: the phase `let`s (`storage`, `libraryId`, `bookId`, `accessPhase`, `surface`, `restorePending`, `libraryLabel`, `libraryMissing`, `status`, `homeError`, `actionBusy`, `preferredLibraryId`, `recentsRevision`) become one `sessionStore`; both host builders' get/set members delegate to it. Neither host interface changes; await order unchanged.
- **Done when:** `sessionStore.test.ts` passes; `libraryActivation.test.ts`, `bookLockController.test.ts`, `projectSession.test.ts`, `sessionInvariants.test.ts`, `projectSession.phase.test.ts`, `sessionState.test.ts` green with no edits; the `^let (storage|libraryId|…)` grep on `projectSession.ts` prints nothing; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; stryker-diff on `sessionStore.ts` ≥ the repo threshold; the five e2e specs named in design.md's Test Plan pass locally; PR body maps the 13 fields to the store and lists the effects.
- **Hard nos:** no edits to `libraryActivation.ts`, `bookLockController.ts`, `bookStore.ts`, `openBookState.ts`, `src/polka/**`, `src/core/**`, `uikit/**`, `knip.json`, `.dependency-cruiser.cjs`, `scripts/check-polka-tree.mjs`; steps 4–7 are later items.
- **Browser check:** N/A (internal state refactor; covered by the five e2e specs).
- **Source:** Owner 2026-12-14 brief (craft-session-state step 3).
