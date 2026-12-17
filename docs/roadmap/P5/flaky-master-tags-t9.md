# flaky-master-tags-t9

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item flaky-master-tags-t9
Status: done

## Scope

- [ ] FV2-6 fix: `e2e/polka-master-tags.spec.ts` "T9 120 pages in Design: the whole book scrolls in budget with its
      tags drawn" sometimes exceeds its long-frame budget (share of frames > 17.7 ms ≤ 0.05; 0.078 on main run
      49855186895 shard 5, red once on PR #1293 run 49834873841; journal rate 0.1). Reproduce, NAME the cause with
      traces / attribution in the PR body.
- [ ] Fix the product (slice / defer the work: no visible stalls) or the test's synchronisation. Never a retry, a
      longer timeout, a skip or a raised budget (`PERF_BUDGETS` untouched).
- [ ] Take `e2e/polka-master-tags.spec.ts` out of `quality/gates.json` `e2e.flakySpecs` if the quarantine PR
      (`flaky-quarantine-master-tags`) is merged when this PR opens; else leave gates.json alone and say so.
- Lanes: own `e2e/polka-master-tags.spec.ts`, the master tags / whole-book Design rendering the cause points to, the
  `flakySpecs` line. Off limits: `src/editor/**` files of open PRs #1283, #1291 (`src/polka/plan/PlanHost.tsx`,
  carry), #1295, polka-shortcuts, polka-site-address (`src/shelf/**`): a cause there is a PR-body note, not an edit.
- **Done when:** the cause is named with evidence in the PR body; 30 consecutive green runs of T9
  (ceil(3 / 0.1)) under CI-like conditions with 0 failures, the share per run and the max in the PR body; the spec
  is out of `flakySpecs` (see above).
- **Perf:** T9's own gate as it stands (share of frames > 17.7 ms ≤ 0.05, max frame ≤ 50 ms); no budget change.
- **Browser check:** Design mode with 120 pages: the whole book scrolls with no stall; a spread's tag menu or "…"
  menu open keeps the cell lifted with its right end shown, as before.
