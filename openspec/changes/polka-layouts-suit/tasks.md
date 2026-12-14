## Implementation

- [x] 1. `best.ts`: export `rankLayouts` and `layoutId`; `bestLayout` reads the ranking (picks unchanged; `best.test.ts` / `best.pbt.test.ts` unedited and green).
- [x] 2. `suits.ts`: `layoutsThatSuit` with the geometry merge; `suits.test.ts` (unit + PBT: first is `bestLayout`, no id repeats).
- [x] 3. `shuffle.ts`: `nextShuffle`; `shuffle.test.ts` with the walk property (from the first, n calls show each once and return; same on every run).

## Manual test scenarios

N/A: core only, no UI (P15b wires the bar).
