## Implementation

- [x] 1. `scripts/with-ratchet-base.mjs`: set `GATE_RATCHET_BASE` to the merge-base unless set; run the command.
- [x] 2. `package.json`: `check:fast` and `agent` run through the wrapper.
- [x] 3. `scripts/with-ratchet-base.test.mjs`: stale-branch pr-policy passes via the wrapper, fails with `GATE_RATCHET_BASE=origin/main` (5/5 pass).
- [x] 4. Fill `docs/roadmap/P5/local-ratchet-merge-base.md` from the process brief; `git grep GATE_RATCHET_BASE -- 'docs/agent-loop*.md'` finds nothing to remove.

## Manual test scenarios

N/A (local tooling, no UI). Evidence: `pnpm check:fast` on this branch (1 commit behind origin/main) prints `OK pr-policy`.
