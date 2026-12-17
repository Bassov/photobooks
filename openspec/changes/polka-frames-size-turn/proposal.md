## Proposal

Roadmap: `docs/roadmap/P5/polka-frames-size-turn.md` (scope / Done when / Browser SoT); Spec `rd-prod-w3` §7 P23b;
UI ref kit `frame-selection-handles`.

### Scope out

- Alt copies, Frame tool, lock / delete / clipboard keys (P23c); sizing several frames at once.
- Kit, door, `src/editor/**`, `src/core/**` edits.

### Delta / Risk

- e2e locks: no pick → no handles, no turn cursor; a handle drag or corner turn → one undo step; Esc while held → no step.
