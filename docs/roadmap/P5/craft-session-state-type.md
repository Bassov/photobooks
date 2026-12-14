# craft-session-state-type

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-session-state-type
Status: done

## Scope

- [ ] Step 2 of `openspec/changes/craft-session-state/tasks.md` (plan: that change's `design.md`; no change dir of its own). New pure `src/editor/session/sessionState.ts`: the `EditorSessionState` union, `BoundLibrary`, `OpenBook`, `SessionUi`, the transitions from design.md and `toSnapshot`. Behaviour-preserving.
- [ ] `src/editor/session/sessionState.test.ts`: one case per transition row; a fast-check PBT (≥100 runs) that `toSnapshot` of any reachable state passes `checkSessionInvariants`.
- [ ] `libraryActivation.ts`, `bookLockController.ts` and `projectSession.ts` import `AccessPhase` / `ProjectSessionSurface` / `ProjectSessionStatus` from `sessionState.ts` instead of declaring their own; nothing else changes. If a step-1 tuple does not fit the union, the union changes here (PR body says so).
- **Done when:** `sessionState.test.ts` passes; `sessionInvariants.test.ts`, `projectSession.phase.test.ts`, `libraryActivation.test.ts`, `bookLockController.test.ts`, `projectSession.test.ts` green with no edits; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; stryker-diff on `sessionState.ts` ≥ the repo threshold; the five e2e specs named in design.md's Test Plan pass locally; PR body lists the transition rows covered and any union change.
- **Hard nos:** no edits to `bookStore.ts`, `openBookState.ts`, `bookHistory.ts`, `src/polka/**`, `src/core/**`, `uikit/**`, `knip.json`, `.dependency-cruiser.cjs`, `scripts/check-polka-tree.mjs`; steps 3–7 are later items.
- **Browser check:** N/A (type-only refactor plus a new pure module; covered by the five e2e specs).
- **Source:** Owner 2026-12-14 brief (craft-session-state step 2).
