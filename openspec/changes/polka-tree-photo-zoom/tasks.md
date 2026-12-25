## Implementation

- [x] 1. Mine the spellings from `git log -p` of the check and its test. Write them into T3's case table in `scripts/check-polka-tree.test.mjs`: each history spelling is red, and so are the Done-when reds; `crop.zoom` read in a test and in product code is green. Red first. Evidence: the table.
- [x] 2. A syntax-tree classifier for `zoom` in TS/JS (`scripts/polka-tree-zoom.mjs`), used by T3, turns the table green. Evidence: the unit run.
- [x] 3. Run the old check (`origin/main`) and the new one over every `src/` file. The places whose verdict changes go in the PR body. Evidence: commit 3841fa26, the PR body list (none in `src/polka`).

## Manual test scenarios

N/A: a check only (no UI).
