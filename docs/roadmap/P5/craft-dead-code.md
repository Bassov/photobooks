# craft-dead-code

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-dead-code
Status: done

## Scope

- [x] No module in `src/` is reachable only from its own tests: `pnpm knip` (which runs `knip --production --include files`) reports no unused files, and it fails when a new test-only module is added. Craft review step 1 (comment 9) and review finding #20 (dead code that looks live): every claim is checked and marked holds / narrower / does not hold in the PR body. A module that is truly dead and outside the off-limits lanes is deleted with its tests; no sweep of tiny helpers or unused exports.
- **Browser check:** none (no behaviour change; dead code only).

## Done note

The four craft-review modules (and four more) were already deleted, and `knip --production --include files` was added to `pnpm knip` (gated in `check:fast` and CI) by #1091 craft-dead-modules. On this branch `pnpm knip` passes; a dummy test-only `src/lib/knipDummyProbe.ts` made it exit 1 (`Unused files (1)`), then it was removed. Finding #20 claims are checked in the PR body; the only edit is the false `scanWalk.ts` skip comment.
