# polka-finish-sheet

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-finish-sheet
Status: done

## Scope

P39a of `rd-prod-w6` (spec §1–§3, §5 P39a and Musts S1–S10). Lane `finish-ui`, after KF3 (#1199), P42a (#1143),
P40c (#1142), w1's P05 (`TileCover`) and w2's P09b (#1194). UI ref `uikit#/feature/finish-sheet` FS01–FS05, FS11;
`pdf-export` PE01–PE05. D8 override: the new tree has no interface size; S8 does not apply. D9: the cover's title is
drawn in `Inter Variable`; missing Cyrillic of the kit faces is not raised. Lane files: `src/polka/finish/**`, one
line each in `src/polka/editor/EditorScreen.tsx` and `src/polka/editor/frame/barModel.ts`,
`e2e/polka-finish-sheet.spec.ts`. Off limits: `uikit/**`, `src/polka/kit*.ts` doors, `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `src/polka/settings/**`, `PolkaApp.tsx`,
`src/core/**`, `src/editor/**`, `src/site/**`, `src/shelf/**`, the rest of `src/polka/editor/**`.

- [x] `finish/FinishHost.tsx`: the kit's `FinishSheet`, `BookSide` and the three card views, open and closed; the
      frame under it `inert`; Esc, the cross and the scrim close it; focus returns to Finish; `sheetOpened()` /
      `sheetClosed()` of `finishRuns`.
- [x] `finish/useFinish.ts`, `finish/bookSide.ts`, `finish/useCheck.ts`: the cards' props from `finishRuns`, the
      book and the kit's words; the side's face is P05's `TileCover`, facts `<w> × <h> cm`, `<n> pages`,
      `<Shop> print shop`; the check runs on each opening, rows by P40c, `checking` while it runs, nothing when it
      throws. Options row closed with its summary; cards at rest with §2's off buttons.
- [x] `finish/useFinishButton.ts`: `{ state: "rest", onPress: open }`; the bar's `finish` reads it.
- [x] `e2e/polka-finish-sheet.spec.ts`: Musts S1–S7, S9, S10 against
      `/uikit/#/full/<slug>?scenario=<name>&still=1`; S1, S2, S7 with a paint check.
- **Browser check:** `?ui=polka` editor: Finish opens the kit's sheet over the frame with the book's title, cover,
  facts, check rows and three cards at rest; Esc / cross / scrim close it and focus returns to Finish.

## Done when

- S1–S7, S9, S10 pass (S8 dropped per D8); `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`
  green; the old editor (no `?ui=polka`) unchanged.
