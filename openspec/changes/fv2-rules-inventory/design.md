## Decisions

1. Rule files: `RULE_FILE_RX` over `git ls-files` (the brief's list plus the files they link as rules). The ledger's set (orchestrator `bin/ledger.py` `RULE_RX`) is printed too, to compare with the 469/869 history.
2. One rule row = a list item (with continuation lines), table body row, prose paragraph or fenced block. Row id = `<path>#<first six words>` (deduped), stable across line moves.
3. `quality/rules-inventory.json`: a default class per file plus per-row overrides; rows with neither are unclassified, overrides matching no row are stale. `--check` exits 1 on either or over `budgets.rules.maxLines`.
4. `quality/budgets.json` (new, read only by these scripts; not `gates.json` `agentRules`): `rules.maxLines` = measured, `rules.target` = 500; check lines and CI minutes per PR from measurements.
5. Checks: workflow jobs parsed by indentation, lint rules by importing the flat config, gates from `gates.json`, `scripts/check-*` by lines. CI: `gh run list` per day over 28 days; `gh run view --json jobs` only for multi-job workflows and failed runs (cached in `.cache/agent/`). A PR failure is PR-only unless the job failed on `main` within 24 h. `--refresh` writes `quality/checks-inventory.json`; without it the tables print from that file.

## Touch-set & Test Plan

- Files: the two scripts and tests, `quality/{rules-inventory,checks-inventory,budgets}.json`, item file.
- Reuse: `main({...})` + CLI guard of `scripts/check-item-done.mjs`.
- Tests (unit, injected I/O): row parsing, classes, budget at and one over; job parsing, failure split, minutes, refresh with fake `gh`.
