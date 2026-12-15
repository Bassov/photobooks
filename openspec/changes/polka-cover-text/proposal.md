## Proposal

Roadmap: `docs/roadmap/P5/polka-cover-text.md`; UI ref `uikit#/feature/cover-editor`.

### Scope out

- The photo (its tab stop, crop): P34d. Bar design / colour: P35b.
- X4: the Back cover cell's slot is one `plan/PlanHost.tsx` line (off limits): deferred, named in the PR.

### Delta / Risk

- Files live in `src/polka/cover/` (the brief's path is stale).
- e2e: empty (place words), happy (typed, one undo step), interact (hover, Esc, Tab order).
