# fv2-kit-lint

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item fv2-kit-lint
Status: done

## Scope

Factory plan v2, FV2-13 (kit half, part 1): `pnpm lint` covers the kit source (`uikit/src/**/*.{ts,tsx}`, tests excluded as in `src`) the way #1294 covered the product: the same rules and the complexity limit with a baseline, while today's kit code passes without edits.

- [x] `eslint.config.js`: lint `uikit/src` (rest of `uikit/` stays ignored); product rules with many kit hits are off for the kit (counts in the PR body); rules with few hits stay on with the hit files exempt
- [x] Complexity: the same `complexity-baseline` rule and limit for the kit; today's over-limit kit functions in `scripts/complexity-baseline.mjs`; `scripts/check-complexity.mjs` walks and reports both trees; `uikit/src/shelf/**` ignored until fv2-kit-shelf-split merges
- [x] Type-aware rules use the kit's own `uikit/tsconfig.json` through `projectService` (no tsconfig edit)
- **Done when:** `pnpm lint` green on main's code with uikit included (cold-cache time before/after in the PR body, at most +30 %); a scratch over-limit function in a kit file fails lint; `pnpm typecheck`, `pnpm knip`, `pnpm uikit:build && pnpm uikit:qa:quick` green
- **Hard nos:** no edits of `uikit/src/**`, `src/**`, `.github/workflows/**`, `quality/**`, `.claude/**`; no new dependency
- **Browser check:** none (lint tooling only)
