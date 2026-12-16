# polka-tray-remove-access

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-tray-remove-access
Status: done

## Scope

P19 of `rd-prod-w2` (spec §8, lane `tray`): removing photos from the product's tray on the kit's `Tray` and
`RemovePhotosDialog`; the photo folder's access notice. UI ref `tray-photos`. After P18 `polka-missing-files`.

- [x] `tray/useRemove.ts`: the tray's `onRemove` ids → photos in a spread's frame first ask (the kit's
      `RemovePhotosDialog` words, the pages of the spread), unplaced ones go without a question; one
      `removeManyFromGallery` op (outside history); one toast `N photos removed from the book` with no `Undo`; the
      tiles stay as `leaving` for 240 ms, then go; focus lands on the next tile, not `body`.
- [x] `tray/RemoveHost.tsx`: the kit's `RemovePhotosDialog` for the photos asked about.
- [x] `tray/TrayHost.tsx`: `onRemove`, `leaving`, the photos with the leaving ones, `RemoveHost` (no exported prop
      changes).
- [ ] Held back (kit gap, PR body): the tile cross (kit `TileCross`) and V3 (kit `TrayNotice` `ask` / `gone`,
      `tray/useFolderAccess.ts`). Both parts fail the product's `exactOptionalPropertyTypes` on one kit line each and
      are held back from `kitBook.ts` by `scripts/check-polka-tree.mjs`; `uikit/**`, `kitBook.ts` and the check
      file are off limits for this lane.
- **Browser check:** `e2e/polka-tray-remove.spec.ts` at 1440 × 900: V1 three picked tiles (two in frames), Del:
  the dialog's words and rect, after it one toast without `Undo`, the tiles close in 240 ms, their frames are empty
  (paint checked); V2 an unplaced photo goes without a question; V4 focus after removal lands on the next tile.

Lane boundaries: only the files above. Off limits: `state/{view,toasts,carry,replace}.ts` (called),
`design/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`,
`src/editor/**`, `src/core/**` (called), `uikit/**`, `frame/barModel.ts`, `vite.config.ts`. D8 override: no
interface size checks.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥ 85 on own files.
- `e2e/polka-tray-remove.spec.ts` covers V1, V2, V4 and passes; `e2e/polka-tray.spec.ts`,
  `e2e/polka-missing-files.spec.ts` still green.
- PR body lists each Must with its test, and the held-back cross and V3 with the exact kit and door lines they need.

## Done

V1, V2, V4 in `e2e/polka-tray-remove.spec.ts`; unit tests in `tray/useRemove.test.ts`, `tray/TrayHost.test.tsx`.
Held back: the tile cross and V3 (`useFolderAccess.ts`) until kit `TileCross` and `TrayNotice` pass the product's
`exactOptionalPropertyTypes` and join `kitBook.ts` (lines in the PR body).
