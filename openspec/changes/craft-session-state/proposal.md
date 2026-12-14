# Proposal: craft-session-state

Roadmap: `docs/roadmap/P5/craft-session-state.md` (scope / Done when). Design only: this change writes no product code; `tasks.md` lists the implementation steps, each briefed as its own item.

### Scope out

- Any edit under `src/**`, `e2e/**`, `uikit/**`, gate configs: the steps in `tasks.md` do that, one PR each.
- Behaviour changes: every step is behaviour-preserving. The only delta (`specs/editor-shell/`, ADDED) writes down phase invariants that already hold today; step 1 locks them with tests.
- The per-book reset itself (`resetOpenBookState()`): owned by review-f17-book-session-reset; steps 4–6 call it.

### Delta / Risk

- Risk: the verbatim-move rule of #106 still holds (the autosave extract dropped a guard). The steps keep await order and early returns, and step 1 records today's phase tuples before anything moves.
- This change dir is NOT archived when the PR lands (archiving deletes it). Step 7 archives it.
