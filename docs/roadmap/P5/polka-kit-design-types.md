# polka-kit-design-types

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-design-types
Status: done

## Scope

`[prep]` KD1 of `rd-prod-w3` (spec §3 KD1 row; lane `kit-design`, KD0 → KD6; after KD0 #1186). No pixel change,
no kit baseline renewed, every `e2e/kit-*.spec.ts` unedited. In lane: `uikit/src/design/**`,
`src/polka/kitDesign.ts`, `src/polka/kitDesign.test.ts`. Off limits: `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md` (a needed line goes in the PR body),
`uikit/src/{masters,cover,settings,shelf,book,frame}/**`, `src/polka/**` else, `src/core/**`, `src/editor/**`;
`DesignSurface/**`, `CarriedCopy/**`, `CropBox` beyond import paths (KD2). D8: no interface-size checks.

- [x] New `uikit/src/design/types.ts`: the types and pure tables the parts share, today in
      `demo/{spreads,state,selection,snap,guides}.ts` (`DesignFrame`, `DesignGrid`, `DesignGuide`, `DesignView`,
      `DesignTool`, `TOOL_KEYS`, `Selection`, `HandleId`, `HandleMode`, `HANDLE_SETS`, `handleSet`, `SMALL`,
      `SnapKind`, `SnapState`, `Caught`, `EqualGaps`, `lineOf`, `lyingLineOf`, `Angles`, `TurnPointer`, `PhotoFit`,
      `ticks`, `mmText`), with nothing of the sample in them; the demo files re-export what moved (old export names
      kept, `uikit/src/masters/**` unedited).
- [x] `demo/turn.ts` moves whole to `design/turn.ts` if it imports nothing of the sample (demo re-exports).
- [x] Leaves closed (import-path edit, plus `spreadMm: { w, h }` defaulting to the sample's `SPREAD_MM` where the
      part measures): `FrameOutline`, `Handles`, `GroupBox`, `Marquee`, `NewFrame`, `LockMark`, `GuideLine`,
      `GapMeasure`, `GridUnder`, `Rulers`, `TurnCursor`, `FrameMenu` (`core/win`).
- [x] Door lines in `src/polka/kitDesign.ts` for the closed leaves and `types` / `turn`, with `kitDesign.test.ts`
      lines; a line that needs a `check-polka-tree.mjs` edit (or fails the app's strict tsc) is held back and named
      in the PR body.
- [x] Unit tests for the moved pure functions (`handleSet`, `lineOf`, `lyingLineOf`, `ticks`, `mmText`) where none
      exist.
- **Browser check:** none beyond the kit design e2e specs that match the touched leaves' classes, run unedited
  (no UI change; nothing in the product imports the new door lines yet).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- `uikit/src/design/types.ts` holds every name above; the demo files only re-export them; the 12 leaves import
  from `design/types` (or `design/turn`), not from `demo/`.
- The kit design e2e specs found by `git grep -l` in `e2e/` for the touched leaves' classes pass unedited.
- PR body lists each Spec KD1 line and how it is met.

## Done note

- 2026-12-15: `design/types.ts` (the 23 names plus `gridOf`, `HANDLES`, `HandleAt`, `SnapTarget`, `SnapEdge`,
  `LINE_PAST`, `RULER_PX`, `Tick`, `SpreadMm`, `DEFAULT_SPREAD_MM`, `DesignPhoto`); `design/turn.ts` moved whole;
  the 12 leaves closed (`GridUnder`, `Rulers` take `spreadMm`; 4 optional props typed `| undefined` for the app's
  strict tsc). All 17 door lines held back: T1 needs them in `DESIGN_MODULES` (off-limits
  `scripts/check-polka-tree.mjs`); a local trial with both edited passed T6 and `pnpm typecheck`.
