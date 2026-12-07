# rd-book-carry-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-carry-flake
Status: done

## Scope

- [ ] `e2e/kit-next-book-carry.spec.ts` DP03 ("Esc puts it back in 240 ms and nothing changes") fails intermittently in CI on PRs that do not touch carry code (#851 run 47689735653, #861 run 47701509424: `startFrames` 14, want ≤ 2). Find the cause in the carry-back code (`uikit/next/src/book/Carried/Carried.tsx`, `uikit/next/src/book/demo/useCarry.ts`) and the spec, and make the way back deterministic; the test is not loosened.
- Lanes: `uikit/next/src/book/Carried/**`, `uikit/next/src/book/demo/useCarry.ts`, `book/scenarios/drag-place-replace/03-carry.ts`, `e2e/kit-next-book-carry.spec.ts`; `design/**` is not edited (D8 is live there): `design/CarriedCopy/**` is checked by grep for the same pattern and reported in the PR body.
- **Done when:** the root cause is named in the PR body with the CI values; DP03's 240 ms, start ≤ 2 frames after the key and removal ≤ 2 frames after the end stay pinned (same or stricter); `pnpm test:e2e:quiet e2e/kit-next-book-carry.spec.ts --repeat-each=20` is green locally, plus a CPU-throttled variant; every other `kit-next-book-*` spec is green.
- **Browser check:** `/uikit/next/#/full/drag-place-replace?scenario=Photo carried to a frame`, press Esc: the photo flies back onto tray tile 08 in 240 ms (no snap), then is gone; the frame and the tray are unchanged.
