# polka-missing-files

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-missing-files
Status: done

## Scope

P18 of `rd-prod-w2` (spec §8, §1 "Missing files", §4 `missing/reviewSlot.tsx`, §13 lane `tray`): the product's
review of missing files on the kit's `MissingReview` and `MissRow`. UI ref `missing-files`. After P10
`polka-tray` (#1241), P11b `polka-whole-book` (#1234), P39b `polka-finish-show` (#1237).

- [x] `missing/reviewSlot.tsx` replaces the stand-in: it installs today's relink auto-detect for the open book (the
      old `RelinkHost` is not mounted in the new tree, nor is `RelinkDialog`).
- [x] `missing/missingModel.ts`: relink statuses → the kit's rows (`file`, `where` = `cover` / `pages …` /
      `in no frame`, `found`), a file on the cover and in a frame one row saying `cover`; the review's open store;
      `Remove` = the photo unplaced from its frames and the cover, one undo step; a folder's files for the rescan.
- [x] `missing/ReviewHost.tsx`: kit `MissingReview` — `Check the folder again` (Find again) = rescan of the photo
      folder, then detect; `Look in another folder…` = Chrome's folder dialog, `rescanRelinkFiles`
      (`stageRescanMatches`), `Relink N photos` = `resolvePendingRelink`; `Stop` drops the search.
- [x] `tray/TrayHost.tsx`: the tray link `N missing` opens the review (three Tray props).
- [x] `finish/shows.ts`: the one `missing` line, so the finish check row gets `Show`.
- **Browser check:** `e2e/polka-missing-files.spec.ts` at 1440 × 900: X1 two files gone — cells say `2 missing`,
  frames show ▲, the tray link `2 missing` opens the review as the kit's "02" (paint checked); X2 `Check the folder
again` after the files return clears all; X3 another folder with one of the two: one row left; X4 a file on the
  cover and in a frame has one row saying `cover`; X5 the 4 behaviours of `e2e/missing-assets-relink.spec.ts` on the
  new screen (old spec unedited).

Lane boundaries: only the files above. Off limits: `plan/**`, `spread/**`, `cover/**`, `design/**`, `slots/**`,
`EditorScreen.tsx`, `state/**` (called), `finish/**` except the one `shows.ts` line, `settings/**`, `uikit/**`,
`src/core/**`, `src/editor/**` (called), `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`.
Redesign overrides D8, D9.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green.
- `e2e/polka-missing-files.spec.ts` covers X1–X5 and passes; `e2e/missing-assets-relink.spec.ts` unedited.
- PR body lists each Must and how it is met, and the `shows.ts` line.
