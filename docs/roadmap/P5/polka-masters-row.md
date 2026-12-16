# polka-masters-row

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-masters-row
Status: done

## Scope

`[feature]` P31a of `rd-prod-w4` (spec §6 P31a table = the Must list, §4 master names, §5 `mastersModel.ts` /
`state/fold.ts` / stand-in `slots/Masters.tsx`, §9 "For the orchestrator" item 2, §12 one-line edits). Lane
`masters`. D8: no interface size. D9: book-page faces stay Inter, Lora. Off limits: `uikit/**`, `src/polka/kit*.ts`,
`scripts/check-polka-tree.mjs`, `src/core/**`, `src/editor/**`, `state/view.ts`, `state/toasts.ts` (call only),
`vite.config.ts`, other `slots/*.tsx`, the files of open PRs #1262, #1263, #1266, #1269 and polka-crop.

- [ ] `src/polka/editor/slots/Masters.tsx` (`MastersAbove`, `masterTag` = `undefined` until P31b),
      `src/polka/editor/masters/{mastersModel.ts,RowHost.tsx,rowActions.ts,state/fold.ts}` + unit tests.
- [ ] `src/polka/plan/PlanHost.tsx`: `Plan`'s `above={<MastersAbove />}` and `tag={masterTag}`, nothing else.
- [ ] M1 the row: kit `MastersRow` above the plan only while the mode is Design; `paper` = thumb `Paper` of
      `parentAsSpread`; 360 × 135 cells wrap by the kit rule, 16 apart.
- [ ] M2 actions: `New master` (`addParent { name: "Untitled", letter: true }`, the new cell takes focus); Rename
      (`NameInPlace` → `renameParent`, empty or unchanged keeps); `Default for new spreads` (`setDefaultParent`, the
      kit's status sentence for 2500 ms); `Delete` (`removeParent { to: "default" }`, toast `deletedSentence` with
      `Undo` → `undoBook`; on the default the row is off with the kit's tooltip and Del says
      `Make another master the default first`).
- [ ] M3 fold kept per book (`polka.mastersFolded.<bookId>`); the kit's keys (arrows, Enter, F2, Shift F10, Del;
      one Tab stop); on mount with masters holding photo frames: `moveParentPhotosToSpreads`. Click / Enter on a
      cell is a no-op hook for P32a.
- [ ] `src/polka/editor/frame/stepWords.ts`, `src/polka/editor/shortcuts/rows.ts` (if present): only §12's P31a lines.
- [ ] `e2e/polka-masters-row.spec.ts`: the Musts above, paint checks for the visible ones.
- **Browser check:** `?ui=polka&testLibrary`, open a book, switch to Design: the Masters row above the whole book;
  New master, rename, default, delete + Undo, fold survives a reload; Arrange shows no row.

## Done when

- Typecheck, deps, knip, `pnpm check:polka-tree`, changed unit tests and `e2e/polka-masters-row.spec.ts` green; every
  row of §6's P31a table works as written or is listed in the PR body with why; the row is absent outside Design.
