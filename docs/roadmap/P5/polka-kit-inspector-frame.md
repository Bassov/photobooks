# polka-kit-inspector-frame

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-inspector-frame
Status: done

## Scope

`[prep]` KD4 of `rd-prod-w3` (spec §3 KD4 row and the "one rule for every item" line: `spreadMm` by prop; lane
`kit-design`, KD0 → KD6; after KD1 #1198, KD2 #1207). No pixel change, no kit baseline renewed, every
`e2e/kit-*.spec.ts` unedited. In lane: `uikit/src/design/Inspector/**`, `uikit/src/design/demo/{inspector,limits,
styles}.ts` (re-exports), the demo wrappers that must pass props, `src/polka/kitDesign.ts`,
`src/polka/kitDesign.test.ts`. Off limits: `uikit/src/design/{typing.ts,TextFrame/**,caretAt.ts,pickRows.ts,
demo/typing.ts}` (#1212), `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`src/polka/README.md`, `uikit/src/{masters,shelf,book,ui,finish}/**`, `src/polka/**` else, `src/core/**`,
`src/editor/**`, `src/site/**`, `src/shelf/**`. D8: no interface-size checks; D9: no Cyrillic gaps.

- [x] `demo/inspector.ts`, `limits.ts`, `styles.ts` → `design/Inspector/{values,limits,styles}.ts` where pure
      (nothing of `demo/`, `sample/`, `book/demo/`, `frame/demo/`); the demo files re-export, the sample's bits
      (`photoFile`, `SAMPLE_OWN`, the paper's colours) stay in them.
- [x] Millimetres from a spread's size: `frameMm`, `rangeOf`, `withMm` take `spreadMm: { w, h }` (default the
      sample's `SPREAD_MM`); `FrameSection`, `SeveralSections`, `CaptionSection` take their millimetres by props
      and import nothing of `design/demo/`.
- [x] `PhotoSection.tsx`: the file facts, `tone`, `missing` and its action (`onReview`) by props; no import of
      `book/demo/book`, `frame/demo/sampleBook` or `design/demo/` (the crop controls move to
      `design/Inspector/crop.ts`, `demo/crop.ts` re-exports); the demo wrappers pass the sample's values.
- [x] Door lines in `src/polka/kitDesign.ts` for `Inspector`, the four sections, `values`, `limits`, `styles`,
      with `kitDesign.test.ts` lines; a line that needs a `check-polka-tree.mjs` edit is held back and named in the
      PR body.
- **Browser check:** none beyond the kit design e2e specs that `git grep -l` in `e2e/` finds for the `pk-insp-*`
  classes, run unedited; the built `uikit/dist` stylesheet is byte-identical.

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- `Inspector/{values,limits,styles}.ts` and the four section files import nothing from `design/demo/`,
  `book/demo/`, `frame/demo/` or the sample book (grep in the PR body).
- Unit tests: `spreadMm` (a non-sample size gives the right mm) and `PhotoSection` `missing` by prop.
- The kit design e2e specs found by `git grep -l` in `e2e/` for the inspector classes pass unedited;
  `pnpm uikit:build` + `pnpm uikit:typecheck` green.
- PR body lists each Spec KD4 line and how it is met.

## Done

`design/Inspector/{values,limits,styles,crop}.ts` (nothing of `design/demo/` or the sample; the demo files
re-export); `frameMm`, `rangeOf`, `withMm` take `spreadMm`; `PhotoSection` takes `DesignPhoto`, `tone`, `onReview`
by props. The eight door lines are held back: each needs a `DESIGN_MODULES` entry in `scripts/check-polka-tree.mjs`
(off limits). The built kit stylesheet is byte-identical; 65 inspector kit e2e tests pass unedited.
