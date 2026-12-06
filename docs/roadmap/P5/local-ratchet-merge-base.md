# local-ratchet-merge-base

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item local-ratchet-merge-base
Status: done

Process item P-20261206-0313-2: local `pnpm check:fast` and `pnpm agent finish` diff the pr-policy ratchet against the origin/main tip, so a branch forked before main added a test file fails `test-file-deleted` (11 of 35 worker runs in 7 d). `docs/roadmap/P5/ratchet-merge-base.md` fixed only `lefthook.yml:21` pre-push.

Expect: `worker_turns_p50` 68 → ≤64 within 20 runs; `worker_cost_p50` 3.80 → ≤3.60; `first_pass_rate` 0.17 → ≥0.17.
Sunset: when ts-agent-rig itself defaults the local ratchet base to `git merge-base HEAD origin/main`; then the wrapper can go.

## Scope

- [x] `package.json` `check:fast` and `agent` run through `scripts/with-ratchet-base.mjs`, which sets `GATE_RATCHET_BASE` to `git merge-base HEAD origin/main` (same rule as `lefthook.yml:21`: an explicit value wins; no origin/main → unset → the rig falls back to the tip).
- [x] Script test: on a branch forked before main added a test file, pr-policy through the wrapper passes; with `GATE_RATCHET_BASE=origin/main` it still fails `test-file-deleted` (the gate is unchanged).
- [x] No `GATE_RATCHET_BASE` workaround lines in `docs/agent-loop*.md`.
- Off limits: `uikit/**`, `e2e/kit-next-*.spec.ts`, `docs/roadmap.md`, `.github/workflows/**`, product code.
- **Done when:** the test above passes; `pnpm check:fast` on a stale branch reports `OK pr-policy`; no `GATE_RATCHET_BASE` workaround lines in `docs/agent-loop*.md`; the PR body states the Expect and that CI is unchanged (rig `pr-policy.yml` already uses the merge-base).
- **Browser check:** N/A (local tooling only; no product code).
