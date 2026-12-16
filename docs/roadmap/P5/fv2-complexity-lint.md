# fv2-complexity-lint

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-complexity-lint
Status: done

Factory plan v2 FV2-13, product half: a complexity limit for new functions in `src/**` (the kit half waits for the redesign kit).

## Scope

- [ ] `pnpm lint` fails a new or changed function in `src/**` (tests excluded) above the limit, picked from today's distribution; functions already above it sit in a checked-in baseline (file + function name + value) and may shrink, never grow. ESLint core `complexity`, no per-line disables.
- [ ] A checker script with a unit test: fails on a new over-limit function and on a baseline function that grows, passes on a shrink and says which entries to lower.
- [ ] Lane: `eslint.config.js`, the baseline + checker (+ test), one `package.json` script; no `src/**` refactors, no new dependency or required check.
- **Browser check:** none (lint-only change).

## Done when

- `pnpm lint`, `pnpm typecheck`, `pnpm knip` green on main's code; the PR body gives the distribution, the limit and the baseline size, and an Expect line.
