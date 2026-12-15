# polka-kit-inspector-spread

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-inspector-spread
Status: done

## Scope

`[prep]` KD5 of `rd-prod-w3` (spec §3 KD5 row and the "one rule for every item" line: `spreadMm` by prop; lane
`kit-design`, KD0 → KD6; after KD4 #1213). Row KM3 of `rd-prod-w4` imports `clampGrid`, `GridKey`, `gridValue`
from `design/Inspector/grid`. No pixel change, no kit baseline renewed, every `e2e/kit-*.spec.ts` unedited. In
lane: `uikit/src/design/Inspector/{grid.ts,GridSection*,BackgroundSection*,TextSection*}` (+ tests),
`uikit/src/design/demo/spreadPanel.ts` (re-exports), the demo wrappers that must pass props,
`src/polka/kitDesign.ts`, `src/polka/kitDesign.test.ts`. Off limits: `uikit/src/design/{Inspector/limits.ts,
demo/drag.ts,demo/snap.ts,FrameMenu/**}`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`src/polka/README.md`, `uikit/src/{masters,shelf,book,settings,ui,finish}/**`, `src/polka/**` else, `src/core/**`,
`src/editor/**`, `src/main.tsx`, `src/oldTree*`. `MasterSection.tsx` is wave 4's (unedited). D8: no
interface-size checks; D9: no Cyrillic gaps.

- [x] `demo/spreadPanel.ts` → `design/Inspector/grid.ts`, the pure part only (`GridKey`, `GridSource`,
      `GRID_RANGES`, `clampGrid`, `gridValue`, `BACKGROUNDS`; nothing of `demo/`, `sample/`, `book/demo/`,
      `frame/demo/`); the sample's `MASTER_GRID`, `BOOK_GRID` and the panel's state stay in the demo file, which
      re-exports the rest.
- [x] `GridSection.tsx`, `BackgroundSection.tsx`, `TextSection.tsx`: parts, `From photo` rows and the frame's lines
      by props, no import of `design/demo/` or sample data (the demo wrappers pass the sample's values).
- [x] Door lines in `src/polka/kitDesign.ts` for `grid` and the three sections, with `kitDesign.test.ts` lines; a
      line that needs a `check-polka-tree.mjs` edit is held back and named in the PR body.
- **Browser check:** none beyond the kit design e2e specs that `git grep -l` in `e2e/` finds for the grid,
  background and text inspector classes, run unedited; the built `uikit/dist` stylesheet is byte-identical.

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- `Inspector/grid.ts` and the three section files import nothing from `design/demo/`, `book/demo/`, `frame/demo/`
  or the sample book (grep in the PR body).
- Unit tests: `clampGrid` / `gridValue` at the edges of every `GRID_RANGES` key; one section rendering non-sample
  values by prop.
- The kit design e2e specs found by `git grep -l` in `e2e/` for the grid / background / text inspector classes
  pass unedited; `pnpm uikit:build` + `pnpm uikit:typecheck` green.
- PR body lists each Spec KD5 line and how it is met.

## Done

`design/Inspector/grid.ts` (`GridKey`, `GridSource`, `GRID_RANGES`, `clampGrid`, `gridValue`, `BACKGROUNDS`;
nothing of `design/demo/` or the sample; `demo/spreadPanel.ts` re-exports); `GridSection` imports `./grid`,
`TextSection` the pure `design/typing`; `BackgroundSection` already took its swatches by props. The four door
lines are held back: each needs a `DESIGN_MODULES` entry in `scripts/check-polka-tree.mjs` (off limits), and the
`TextSection` line also needs app-tsc fixes in `Inspector/Inspector.tsx` and `design/typing.ts` (out of lane). No
CSS or CSS import changed; 29 inspector kit e2e tests pass unedited.
