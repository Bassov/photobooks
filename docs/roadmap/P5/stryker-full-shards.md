# stryker-full-shards

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item stryker-full-shards
Status: done

## Scope

Nightly `stryker-full` is red/cancelled (run 50261200560, 2026-12-18): `mutate (9)`, the `rest` catch-all in
`scripts/stryker-shards.mjs`, hit the 300-min job cap at 69 % (17 697 / 22 771 mutants). The redesign put
`src/polka/**` and `src/shelf/**` into the catch-all.

- [x] `scripts/stryker-shards.mjs`: split the catch-all so every shard is well under the cap (target ≤ 180 min,
      by mutant count): `src/polka/**` gets its own shards (split by subdir), other dirs placed where they fit, the
      last shard stays the catch-all; header comment numbers updated.
- [x] `.github/workflows/stryker-full.yml`: matrix line in step with `SHARDS`.
- [x] `scripts/stryker-shards.test.mjs` green; a case for the new structure.
- [x] Earlier run 50015420079 (2026-12-17) shard 9 initial-run failure: check whether it still fails on main; fix the
      cause if it does (no skip).
- **Browser check:** none (CI script change).

## Done when

- A `workflow_dispatch` run of `stryker-full` on the branch is started; the PR body names its URL and lists per-shard
  mutant counts before/after.
- No shard has more than ~9 000 mutants; `core` noted if near the cap.
- Shard script unit tests green.
- No `stryker.config.mjs` threshold/break, `quality/gates.json` or product-code change.
