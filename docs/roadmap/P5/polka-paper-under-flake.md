# polka-paper-under-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-paper-under-flake

## Scope

- [ ] `e2e/polka-paper-under.spec.ts:126` U2 "with none, no layer and the old tree paints as before" (red on #1201, #1206, #1269, #1272, #1273 run 49744307830 shard 11/16; line 145, two byte-compared shots of the pair differ): find the cause (product race or a shot before the paint settles) and fix it; the byte-for-byte assertion stays.
- [ ] The same shoot-before-settled pattern in the spec and in `e2e/polka-crop.spec.ts:287` C1 (red once on its ±2 channel check, line 359): fixed the same way and listed in the PR body.
- **Done when:** `pnpm test:e2e:quiet e2e/polka-paper-under.spec.ts --repeat-each=10` passes locally (count in the PR body, with how the failure was reproduced); PR body: cause, fix, each changed assertion.
- **Browser check:** none (e2e and the paper's test page only).
- **Hard nos:** no edit to `src/polka/editor/design/**`, `kitDesign.ts`, `src/polka/editor/layouts/**`, `src/shelf/**`, `src/site/**`, `src/polka/cover/**`, `state/replace.ts`, `src/polka/editor/masters/**`, `slots/Masters.tsx`, `plan/PlanHost.tsx`, `uikit/**`; no loosened assertion.
