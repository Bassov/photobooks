# polka-kit-design-text

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-design-text
Status: done

## Scope

`[prep]` KD3 of `rd-prod-w3` (spec §3 KD3 row, R6, §10 P27b; lane `kit-design`, KD0 → KD6; after KD2 #1207). w4's
KM3 (`uikit/src/masters/MasterTextPanel.tsx`) imports these modules later: they stay importable. No pixel change, no
kit baseline renewed, every `e2e/kit-*.spec.ts` unedited. In lane: `uikit/src/design/**`, `src/polka/kitDesign.ts`,
`src/polka/kitDesign.test.ts`. Off limits: `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`src/polka/README.md` (a needed line goes in the PR body), `uikit/src/{masters,cover,settings,shelf,book,frame,finish,ui}/**`,
`src/polka/**` else, `src/core/**`, `src/editor/**`, `src/shelf/**`, `src/site/**`. D8: no interface-size checks; D9:
no Cyrillic gaps.

- [x] `uikit/src/design/demo/typing.ts` moves to `uikit/src/design/typing.ts` (pure: nothing of the sample book or
      `design/demo/`; `clickedTextBox` takes `spreadMm`, default the sample's); the demo file re-exports it and keeps
      the sample's `liveValues`, so callers keep working unedited.
- [x] New `uikit/src/design/TextFrame/TextMarks.tsx`: the caret, the picked ground, the Enter pieces and the
      hidden-line rule over a text element given by `measure: () => Element | null`, `at`, `from`, `text`.
      `TextFrame.tsx` draws its marks through it (no own copy left); its lines keep the caret through `caretLines`,
      so the kit's DOM and paint stay as today.
- [x] `caretAt.ts`, `pickRows.ts` take their types from `design/typing`.
- [x] Door lines in `src/polka/kitDesign.ts` for `TextMarks` and `typing`, with `kitDesign.test.ts` lines; a line
      that needs a `check-polka-tree.mjs` edit is held back and named in the PR body.
- **Browser check:** none beyond the kit design e2e specs that `git grep -l` in `e2e/` finds for the text frame,
  caret and pick classes, run unedited.

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- `design/typing.ts` and `TextMarks.tsx` import nothing from `design/demo/` or the sample book (grep in the PR body);
  `TextFrame.tsx` draws its marks through `TextMarks`.
- The kit design e2e specs found by `git grep -l` in `e2e/` for the text frame / caret / typing classes pass
  unedited; `pnpm uikit:build` + `pnpm uikit:typecheck` green.
- PR body lists each Spec KD3 line and how it is met.

## Done note

`design/typing.ts` (pure; the demo re-exports it and keeps `liveValues`), `TextFrame/TextMarks.tsx` (`measure`, `at`,
`from`, `text`; the ground, Enter pieces (`entersOf` in `pickRows.ts`), the hidden-line count by `onHidden`, and a
caret over lines that hold none), `TextFrame.tsx` through it with its caret kept in its lines (`caretLines`). The two
door lines are held back: each needs a `DESIGN_MODULES` entry in `scripts/check-polka-tree.mjs` (off limits; T1
fails without it). 101 kit text / caret / pick e2e tests pass unedited.
