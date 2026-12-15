# polka-tray

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-tray
Status: done

## Scope

P10 of `rd-prod-w2` (spec §8, §2 "Tray data", §4 slots, §13 lane `tray`): the product's photo tray on the kit's
`Tray`. UI ref `editor-shell-filmstrip`. After K2 `polka-kit-tray` (#1155) and P09a `polka-editor-frame` (#1174).

- [x] `src/polka/editor/slots/Tray.tsx` replaces the stand-in; `tray/TrayHost.tsx` feeds the kit `Tray`.
- [x] `tray/trayPhotos.ts`: `deriveGalleryView` → kit `TrayPhoto`; `placed` = in a frame of a **spread** only (cover
      and endpapers not counted, filtered here; `core/selectors/placements.ts` unedited); `lowRes` =
      `isAssetLowRes`; `taken` = `getAssetTimeMs`; `missing` from the relink status; `src` the thumb; no `tone`.
- [x] `tray/useTrayRun.ts`: `importProgressStore` → `Reading photos`; import errors → `leftOut` with the kit's three
      reasons: unsupported type `format`, HEIC `heic`, else `unread`.
- [x] `tray/trayPrefs.ts`: the tile height under the new key `photobooks.polka.tray.v1` (Designer decision).
- [x] Folder menu: `Check for new photos` → `checkForNewPhotos()`, then the kit's note with the number;
      `Change photo folder…` → the kit's question, then Chrome's folder dialog and `changePhotoFolder()`.
- [x] Sort `added | captured | name` (not remembered); counts, `Unplaced`, one low-res counter (no tile badge).
- [x] A click on a placed tile (the tick) → the photo's next frame on a spread → `view.open(spread)` with the frame
      picked. `onCarry`, `sources`, `onChoose` → `state/carry`, `state/replace`.
- [x] `Fill empty frames` → op `fillBook` in the tray's present order; the kit's off reasons.
- [x] Door lines in `src/polka/kitFrame.ts` (+ test) for `Tray`, `trayModel`, `trayFolder`, with their
      `FRAME_MODULES` entries in `scripts/check-polka-tree.mjs` (tray lines only).
- **Browser check:** `e2e/polka-tray.spec.ts` at 1440 × 900: T1 "Photos placed" rects and counts with a 12-photo
  folder; T2 `Reading photos`, files not added with three reasons; T3 `Unplaced`, "Every photo placed", the sort
  menu; T4 the low-res counter equals `countLowResAssets`; T5 a photo only on the cover: no tick, unplaced; T6 the
  tick's click opens the spread with the photo picked; T7 resize by the handle, reload, the height holds; T8 the
  cases of `e2e/filmstrip.spec.ts` and `e2e/placed-badge.spec.ts` that still have a place (import, order, jump),
  named in the PR body. T9 dropped by D8 (no interface size in the new tree). Visible Musts (T1, T3, T5) checked
  by paint (`elementsFromPoint` / clipped pixels).

Lane boundaries: only the files above. No `uikit/**`, `src/core/**`, `src/editor/**`, `EditorScreen.tsx`,
`frame/**`, `state/**` (called, not edited), `plan/**`, `slots/Plan.tsx`, `spread/**`, `finish/**`, `settings/**`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`. Old `filmstrip` / `placed-badge` specs unedited.
Redesign overrides D8 (no interface size), D9.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green.
- `e2e/polka-tray.spec.ts` covers T1–T8 and passes; old `filmstrip` / `placed-badge` specs unedited and green.
- PR body lists each §8 table row and Must and how it is met, plus the T8 case list.
