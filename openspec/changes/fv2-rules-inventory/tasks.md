## Implementation

- [x] 1. `scripts/inventory-rules.mjs` + test: file set, rule rows, classes, ledger total, `--check` budget (`scripts/inventory-rules.test.mjs::--check passes at the budget and fails one line over`).
- [x] 2. `quality/rules-inventory.json`: a class for every rule row (468 rows, 0 unclassified, 0 stale).
- [x] 3. `scripts/inventory-checks.mjs` + test: static checks with LOC, CI minutes and failures from `gh`, `--refresh` (`scripts/inventory-checks.test.mjs::--refresh collects up to yesterday over --days and writes the snapshot it prints`).
- [x] 4. `quality/checks-inventory.json` generated (2026-11-18..2026-12-15); `quality/budgets.json` from the measured numbers.

## Manual test scenarios

N/A (no UI): `node scripts/inventory-rules.mjs --check` exits 0 and `node scripts/inventory-checks.mjs` prints the tables on the tree.
