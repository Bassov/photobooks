# design-r110-design-stage-size

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r110-design-stage-size
Status: done

## Scope

- [ ] **M322:** in Design the stage and its paper take the spread's proportion `size.w / size.h` (`uikit/src/design/DesignSurface/Layers.tsx`), so the frames' layer, guides and handles are fractions of the true box; an A5 portrait spread (pages 8–9) is 972.2 × 689.73 at 1440 × 900 and 718.58 × 509.8 at 1280 × 720, not cut at the sample's 560 / 210.
- [ ] The kit's 1224 × 459 sample is unchanged; `SpreadPaper` keeps its 560 / 210 default for every caller that passes no proportion (listed in the PR body).
- [ ] e2e: A5 portrait book, Design, pages 8–9 at 1440 × 900 and 1280 × 720 — paper box ±1 px, a frame's handles box equals its drawn photo box ±1 px, the paper's bottom is reachable (`elementsFromPoint` at 90 % height hits the paper); the kit sample stays 1224 × 459.
- **Done when:** the boxes above; `pnpm uikit:build && pnpm uikit:qa:quick` green; typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** A5 portrait book, Design at 1440 × 900, pages 8–9: both pages whole, a photo's handles on its frame.
- **Source:** Designer parity rd-prod-w6 p3 (Round 110).
