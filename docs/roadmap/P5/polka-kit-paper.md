# polka-kit-paper

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-paper
Status: done

## Scope

`[prep]` K4 of `rd-prod-w2` (spec §2 R1, §3 count rule, "Doors", K4 row; lane `kit-book`, after K3 #1156). No
pixel changes: the kit draws what it draws today; no kit e2e edited. Off limits: `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `src/polka/kitFrame.ts`, `src/polka/kitCover.ts`,
`uikit/src/frame/**`, `uikit/src/cover/**` (read only), `src/polka/**` but `kitBook.ts`, `src/core/**`,
`src/editor/**`, `src/site/**`. K5 (`PhotoInFrame`, `PhotoExtent`, `Carried`) is the next item.

- [x] New `uikit/src/book/SpreadPaper/Slot.tsx`: today's `Slot`, `Crop`, `NO_CROP`, `straightenScale` moved; the
      picture's address by prop `srcAt`; no demo or sample import.
- [x] New `SpreadPaper/PaperBox.tsx`: the `.pk-spread` box and `.pk-spread-gutter`, children inside;
      `SpreadPaper.tsx` draws through `PaperBox` and `Slot`.
- [x] New `SpreadOnTable/OnTable.tsx`: the spread on the table over `frames: readonly Frame[]`, `paper: ReactNode`,
      `label`, children; `SpreadOnTable.tsx` becomes the sample's wrapper.
- [x] `CarriedSpread.tsx`: `paper: ReactNode` in place of `book`, `index`; its call site passes `SpreadPaper`.
- [x] `place` moves to `uikit/src/book/place.ts` (`design/demo/place.ts` re-exports it); `QuietOver.tsx`,
      `PaperText.tsx` import paths. Door lines in `src/polka/kitBook.ts` only where `check-polka-tree` allows them.
- **Browser check:** none (no pixel change; the kit's spread e2e specs pass unedited).

## Done when

- Unit tests: `OnTable`, `PaperBox`, `Slot` draw their slots and pass their props through; the moved helpers.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green;
  `SpreadPaper`, `SpreadOnTable`, `CarriedSpread` render through `PaperBox` / `Slot` / `OnTable` with no own
  sample-book data inside the views; the kit's spread e2e specs pass unedited; the PR body lists the Spec K4 lines
  and how each is met.

## Done

- 2026-12-14: `Slot` (photo with `tone` and `ratio`, `srcAt`; own `SLOT_MAT_COLOR`), `PaperBox` (`style`, `over`
  after the fold) and `OnTable` (`frames` = the quiet `+` boxes, optional `label`) as views with no demo or sample
  import; `SpreadPaper` keeps the sample's `Slot` wrapper, `SpreadOnTable` the `onOver` bookkeeping, `BookDemo`
  passes `CarriedSpread` its paper. No door lines yet: `BOOK_MODULES` in `check-polka-tree.mjs` pins them (off
  limits here, as K3); `Slot`, `PaperBox`, `OnTable`, `place`, `types` are ready for them.
