# craft-session-state

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-session-state
Status: done

## Scope

- [x] Craft review step 11 (design change first). Write `openspec/changes/craft-session-state/` (proposal, design, tasks) for the open session's state: one `EditorSessionState` (tagged union of phases) with named transitions, behind controllers that take only real ports. Today that state sits behind `LibraryActivationHost` (`src/editor/session/libraryActivation.ts`) and `BookLockControllerHost` (`src/editor/session/bookLockController.ts`), over module `let`s in `src/editor/projectSession.ts` (excluded from mutation). Docs only: no `src/**`, `e2e/**`, `uikit/**` or `openspec/specs/**` edit.
- [x] design.md has the member table of both host interfaces (member, kind, where it lives after), the state shape with each transition mapped to today's code path, and the mutation plan (when `projectSession.ts` leaves `mutation.temporaryExcludes`).
- [x] tasks.md has ≥3 ordered, behaviour-preserving steps, each with ≤6 files, its test and Depends, and names the step that uses `resetOpenBookState()` from review-f17-book-session-reset.
- **Done when:** `openspec validate craft-session-state --strict` passes; the member table covers both interfaces (count in the PR body); the PR diff touches only the change dir, this file and its roadmap line. The change dir stays unarchived until its last step.
- **Browser check:** N/A (docs only).
- **Source:** Owner 2026-12-13; craft list step 11; verifier ruling «a redesign of the session's state, not a refactor … a design change with its own spec».
