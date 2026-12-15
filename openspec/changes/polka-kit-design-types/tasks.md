## Implementation

- [x] 1. `uikit/src/design/types.ts`: the 23 names of the KD1 row (plus what they need: `HANDLES`, `HandleAt`, `SnapTarget`, `SnapEdge`, `LINE_PAST`, `RULER_PX`, `Tick`, `gridOf`, `SpreadMm`, `DEFAULT_SPREAD_MM`, `DesignPhoto`); no import of `demo/` or the sample (`book/types`, `design/turn` only).
- [x] 2. `demo/turn.ts` moved whole to `design/turn.ts` (it imports nothing); `demo/turn.ts` re-exports it.
- [x] 3. `demo/{spreads,state,selection,snap,guides}.ts` re-export every moved name (same values; `types.test.ts`).
- [x] 4. The 12 leaves import from `design/types`, `design/turn`, `book/types`, `book/place`, `core/win`; `GridUnder` and `Rulers` take `spreadMm` (default 560 × 210); optional props typed `| undefined` where the app's strict tsc needs it (`Handles.set`, `FrameOutline.open`, `Caught.frame`, `FrameMenu` `keys`).
- [x] 5. Unit tests `uikit/src/design/types.test.ts`: `handleSet`, `gridOf`, `lineOf`, `lyingLineOf`, `ticks`, `mmText`, re-exports.
- [x] 6. Door lines: all 17 held back (T1 needs `DESIGN_MODULES` in the off-limits `scripts/check-polka-tree.mjs`); a local trial with both files edited passed `check:polka-tree` (T6) and `pnpm typecheck`; listed in the PR body.

## Manual test scenarios

N/A: no UI change (import paths and types only); the kit design e2e specs for the touched leaves run unedited.
