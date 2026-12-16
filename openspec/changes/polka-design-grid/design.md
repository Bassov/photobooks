## Decisions

1. The grid is the engine's: `resolveLayoutGrid`'s values become the kit's `DesignGrid` and the kit `GridUnder`
   draws it at the spread's mm (`gridOf` bands equal the engine's for facing pages). A single page shows its half
   of a 200 % `GridUnder`, so `inside` stays at the spine.
2. It lies in `Paper`'s `under` (P24p): `Layers`' `under` sits beneath the kit's opaque `PaperBox`. One `DesignHost`
   prop moves (host gap, named in the PR).
3. `Custom` when the spread overrides a field; `Custom` writes the shown numbers as its own, `From master` =
   `resetSpreadGrid`. No master: a field the spread overrides writes `setSpreadGrid`, else `setBookGrid`.
4. Ranges: `GridSection` clamps to `GRID_RANGES` (inside the engine's) before `onValue`. `Same on all sides` is local.
5. UI: kit primitives `GridUnder`, `GridSection`, `BackgroundSection` (+ `BACKGROUNDS`), the kit's tokens as the
   kit draws them; no new token. `grid.css` copies the sections' Inspector.css rules (no raw colour; the cyan is
   `GridUnder.css`'s own). Skill `ui-review` before push.

## Touch-set & Test Plan

- Files: `src/polka/editor/design/grid/gridValues.ts`, `src/polka/editor/design/grid/GridLayer.tsx`,
  `src/polka/editor/design/grid/SpreadPanel.tsx`, `src/polka/editor/design/grid/grid.css`,
  `src/polka/editor/design/slots/Grid.tsx`, `src/polka/editor/design/panel/slots/Spread.tsx`,
  `src/polka/editor/design/DesignHost.tsx`, `src/polka/editor/design/slots/slots.test.ts`, `src/polka/kitDesign.ts`,
  `scripts/check-polka-tree.mjs` (door list), each with its test.
- Tests: unit per file; e2e per the roadmap Musts (empty, happy, interact).
