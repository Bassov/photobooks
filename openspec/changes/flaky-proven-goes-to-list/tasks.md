## Implementation

- [x] 1. Rig: `agent finish` repeats added/changed e2e specs 16 times on the built app before the push and stops on a failure (Bassov/ts-agent-rig#20, `test/unit/finish-e2e-repeat.test.ts`).
- [x] 2. Rig: the flaky-journal proof needs both results on one commit and never counts a frame-budget gate (`test/unit/flaky-journal.test.ts`).
- [x] 3. Measure four weeks of main flakes and pick the count (table in the PR body and in https://github.com/Bassov/ts-agent-rig/pull/20).
- [x] 4. `docs/agent-loop.md` stage 12 describes the pre-push repeat (commit 230c068e).

## Manual test scenarios

N/A: no interface change. Throwaway spec (never committed) failing on every 4th repeat, run through the rig gate on this host: the app was built, Playwright ran `···F`, stopped at the first failure and the gate returned `block` (45 s).
