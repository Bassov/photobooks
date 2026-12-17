# main-red-complexity-ruletext

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item main-red-complexity-ruletext
Status: done

## Scope

- [ ] Main red: `checks` fails the complexity baseline on `ruleText` in `src/core/print/preflightText.ts` (31 > baseline 27, merge race of #1294 and #1293). Split `ruleText` (lookup table / small helpers) with every text byte-identical; never raise the baseline — drop the entry if ≤15, else lower it. New helpers ≤15. Touch only `preflightText.ts` (+ its test) and the one baseline line.
- **Done when:** `pnpm lint` passes; `scripts/complexity-baseline.mjs` has no number above the measured value; preflightText / print preflight unit tests pass unchanged.
- **Browser check:** none (pure text builder, no UI change; unit tests pin every rule text).
