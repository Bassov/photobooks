# ci-burn-in-cap

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item ci-burn-in-cap
Status: done

## Scope

- [ ] `.github/workflows/integration.yml` `e2e-burn-in`: past a cap of 10 targets, burn in the 10 specs with the most changed lines (ties by path) and log the dropped ones; ≤10 targets run exactly as today. Job `timeout-minutes` ≤45 (the burn-in step stops earlier so the finalize meta is still written). Check name, job outputs and `burn-in-meta` stay as they are.
- Seen 2026-12-12: #1061 changes 161 e2e files; its burn-in (`--repeat-each=10 --workers=1`, no timeout) ran >120 min twice (run 48949289857 attempts 1 and 2, cancelled) while the 16 e2e shards were green in ~10 min, so the PR could not merge.
- **Done when:** the step's selection on the #1061 list (`git diff --name-only origin/main...origin/fix/demo-book-clean -- e2e/`) keeps 10 specs and logs 151 dropped; 3 targets run all 3 at the same count; actionlint passes on the change; PR CI green.
- **Browser check:** none (CI workflow only).
