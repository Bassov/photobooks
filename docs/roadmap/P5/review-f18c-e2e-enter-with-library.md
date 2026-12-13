# review-f18c-e2e-enter-with-library

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f18c-e2e-enter-with-library
Status: done

## Scope

Finding 18, part c (parts a #1089 and b #1102 are merged): most product e2e specs enter the editor with no library, a path no user takes.

- [ ] The shared e2e entry helper `openSessionEditor` (`e2e/fixtures/`) opens the editor on a new library book by default (memory library + new book, the end state of Welcome → Create Library → New book).
- [ ] An explicit opt-out (`withoutLibrary: true`) keeps the session-only entry; only specs that test the no-library case use it, each with a reason at the call site.
- [ ] Spec files are edited only where the new default breaks them; past ~15 such files, the rest go to a follow-up item.
- [ ] Product bugs the new path finds are fixed here or filed as new items.
- **Browser check:** e2e only — the edited helper and every spec that calls it.

## Done when

- The PR body gives before/after counts of product specs that enter the editor without a library (only opt-outs remain, each with a reason).
- `pnpm test:e2e:changed:quiet` is green, plus every spec file this PR edits.
