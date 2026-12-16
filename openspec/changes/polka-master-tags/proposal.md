## Proposal

Roadmap: `docs/roadmap/P5/polka-master-tags.md`. UI ref `master-tag`, `masters-row`; Spec `rd-prod-w4` §6 P31b.

### Scope out

- `Edit master A` opens nothing until P32a; the panel's select is P31c; the tag's `changed` count is P33.
- No spec delta.

### Delta / Risk

- `PlanHost`: the missing P11b line `tag={masterTag}` (the brief says it exists; it does not).
- `RowHost`: two pass-through props (`source`, `onCarry`) and an exported `MasterThumb`, the only way to the row.
- The cell's 3 px take line is held back: its context has no door, and the door check is off limits.
