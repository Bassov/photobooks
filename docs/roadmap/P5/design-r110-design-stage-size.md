# design-r110-design-stage-size

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r110-design-stage-size
Status: done

## Scope

- [x] **M322:** in Design the stage and its paper take the spread's proportion `size.w / size.h` (`uikit/src/design/DesignSurface/Layers.tsx`), so the frames' layer, guides and handles are fractions of the true box; an A5 portrait spread (pages 8–9) is 972.2 × 689.73 at 1440 × 900 and 718.58 × 509.8 at 1280 × 720, not cut at the sample's 560 / 210.
- [x] The kit's 1224 × 459 sample is unchanged; `SpreadPaper` keeps its 560 / 210 default for every caller that passes no proportion (listed in the PR body).
- [x] e2e: A5 portrait book, Design, pages 8–9 at 1440 × 900 and 1280 × 720 — paper box ±1 px, a frame's handles box equals its drawn photo box ±1 px, the paper's bottom is reachable (`elementsFromPoint` at 90 % height hits the paper); the kit sample stays 1224 × 459.
- **Done when:** the boxes above; `pnpm uikit:build && pnpm uikit:qa:quick` green; typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** A5 portrait book, Design at 1440 × 900, pages 8–9: both pages whole, a photo's handles on its frame.
- **Source:** Designer parity rd-prod-w6 p3 (Round 110).

## Done note

- The paper gets `aspect-ratio: size.w / size.h` inline; the stage has no height of its own, so it and the `.pk-design-over` layer follow the paper. `SpreadPaper` and its CSS are untouched.
- `uikit:qa:quick` is gone since #1073; `uikit:build` + `uikit:typecheck` ran green instead. The kit's 1224 × 459 pin is `e2e/kit-next-frame-table.spec.ts` (green).
- finalize self-check `evidence` fails only on `tasks.md` in change dirs left on `origin/main` (design-r3-book-cover, fix-flaky-node-tests, library-json-schema), not this item.
