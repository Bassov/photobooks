## Decisions

1. A Node wrapper (`scripts/with-ratchet-base.mjs <cmd> [args]`) instead of inline `${VAR:-$(…)}` in `package.json`: npm scripts run under `cmd.exe` on Windows, and a module is unit-testable. Same rule as `lefthook.yml:21`: explicit non-empty `GATE_RATCHET_BASE` wins; `git merge-base HEAD origin/main` otherwise; failure → leave unset (rig falls back to the origin/main tip).
2. Wrap `check:fast` and the whole `agent` script (the rig exposes no per-subcommand hook): `stamp-green` runs A, and `finish` pushes through the pre-push hook that already sets the base.
3. The wrapper passes the caller's env to `git merge-base`, so a hook's `GIT_DIR` is honoured and tests can point it at a temp repo.

## Touch-set & Test Plan

| File                                          | Reason                                           |
| --------------------------------------------- | ------------------------------------------------ |
| `package.json`                                | `check:fast` and `agent` run through the wrapper |
| `scripts/with-ratchet-base.mjs`               | new wrapper                                      |
| `scripts/with-ratchet-base.test.mjs`          | temp-repo test with the real rig pr-policy       |
| `docs/roadmap/P5/local-ratchet-merge-base.md` | item filled from the process brief               |

- Reuse: rig `ts-rig-gate pr-policy` unchanged; `lefthook.yml` expression.
- Tests (unit): temp git repo, main adds `e2e/*.spec.ts` after the fork → pr-policy via the wrapper exits 0; `GATE_RATCHET_BASE=origin/main` → non-zero with `test-file-deleted`; explicit value kept; no origin/main → unset; `main` exit codes. No e2e (no product code).
