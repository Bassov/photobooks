# flaky-quarantine-master-tags

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item flaky-quarantine-master-tags

## Scope

- [x] Add `e2e/polka-master-tags.spec.ts` to `quality/gates.json` `e2e.flakySpecs` (T9 perf flake, main run 49855186895); the spec now runs report-only in e2e-flaky. The cause is fixed by `flaky-master-tags-t9`.
- **Browser check:** none (CI config only).
