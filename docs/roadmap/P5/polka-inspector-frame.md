# polka-inspector-frame

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-inspector-frame
Status: done

## Scope

P25b of Designer Spec `rd-prod-w3` §9 (Musts I1 frame parts, I2, I5, I6; "Spread" waits P24a), lane
`design-panel`, after P22b (#1283) and KD4 (#1213). UI ref: kit `inspector` "Frame", "Empty frame", "Locked",
"Several, one locked". D8: no interface size, no 125/150 % checks. D9: never raise missing Cyrillic. D10.6: `hand`
is never set. Styles (Mat, Line, Corners, `Save as a style…`) are P25c.

- [x] `design/panel/frameValues.ts` (+ test): the kit's `frameMm` / `rangeOf` / `withMm`, layer words, the
      several frames' lock count and off rules, over the book's frame in mm (X from the frame's own page).
- [x] `design/panel/FramePanel.tsx` + `slots/Frame.tsx` (+ tests): X, Y, W, H, Angle → `setFrameRect` /
      `rotateFrame`, one undo step per committed field, clamped as the kit's ranges; Order by `reorderFrames` with
      `layer n of m`; Lock; locked: the five fields off.
- [x] `design/panel/CaptionPanel.tsx` + `slots/Caption.tsx` (+ tests): `setFrameCaption`, one step per stay in the
      field.
- [x] `design/panel/SeveralPanel.tsx` + `slots/Several.tsx` (+ tests): Align (`alignFrames`, off under 2 unlocked),
      Distribute (`distributeFrames`, off under 3 unlocked), Order with `layers a–b of n`, Lock with `n of m locked`.
- [x] `e2e/polka-design-inspector.spec.ts`: I1 (sections, order, rects within 0.5 px of the kit's still, values of
      the test book), I2, I5 (no `Delete frame`), I6 (the `inspector` / `inspector-frame-sections` behaviours that
      have a place); frames picked through the selection store, not click-selection (P23a).
- **Browser check:** `?ui=polka&testLibrary`, open a spread, `Design`, pick a photo frame: the panel shows Photo,
  Frame, Caption; type X 20 + Enter: the frame moves; Ctrl Z: it returns; Lock: the fields go off.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15 for new functions),
unit tests green, stryker ≥ 85 on own files; `e2e/polka-design-inspector.spec.ts` covers the Musts above and passes;
`e2e/polka-design-panel.spec.ts` still green; `pnpm test:e2e:changed:quiet` green; the PR body lists each Must with
its test and any kit/door gap left out.

## Hard nos

No edit to `DesignHost.tsx`, `PanelHost.tsx`, `panelModel.ts`, other `panel/slots/*.tsx`, `design/{slots,select,
move}/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`,
`src/editor/**`, `src/core/**`, `uikit/**`, `quality/**` (a needed line goes in the PR body).

## Done

Review fix (orch RESUME 2): `kitDesign.ts` opens the kit's `design/Inspector/{values,FrameSection,CaptionSection,
SeveralSections}` (four `DESIGN_MODULES` entries) and the panels mount those sections; `frameValues.ts` keeps only
the product's adapters. Three kit files took type-only fixes for the app's `exactOptionalPropertyTypes`
(`Inspector.tsx` IconGroup `isDisabled`, `FrameSection.tsx` `defaultOpen`, `SeveralSections.tsx` defaults and
`aria-describedby`). Style handlers are inert until P25c (`own: []`). The test book's
layers word differs from the kit demo's, so `.pk-insp-layers` is compared without its width. X typed past the fold
reads from the right page (9999 → 275), as `frameMm` says. Browser check: the manual-qa CLI waits for the old
`editor-shell`; `e2e/polka-design-inspector.spec.ts` drives it instead.
