# Proposal: craft-session-state

Roadmap: `docs/roadmap/P5/craft-session-state.md`. Design only; `tasks.md` steps are briefed one by one.

### Scope out

- Edits under `src/**`, `e2e/**`, `uikit/**` and gate configs: left to the steps.
- `resetOpenBookState()` itself: owned by review-f17-book-session-reset.

### Delta / Risk

- The ADDED delta writes down invariants that hold today; no behaviour changes.
- Risk: dropped guards; the #106 verbatim rule holds (design Decision 4).
