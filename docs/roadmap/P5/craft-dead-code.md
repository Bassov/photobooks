# craft-dead-code

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-dead-code

## Scope

- [ ] No module in `src/` is reachable only from its own tests: `pnpm knip` (which runs `knip --production --include files`) reports no unused files, and it fails when a new test-only module is added. Craft review step 1 (comment 9) and review finding #20 (dead code that looks live): every claim is checked and marked holds / narrower / does not hold in the PR body. A module that is truly dead and outside the off-limits lanes is deleted with its tests; no sweep of tiny helpers or unused exports.
- **Browser check:** none (no behaviour change; dead code only).
