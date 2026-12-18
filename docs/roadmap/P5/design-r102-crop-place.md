# design-r102-crop-place

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r102-crop-place
Status: done

## Scope

- [x] **M306** (Designer parity rd-prod-w3 p2): while crop is on in Design, the table's status line (`.pk-status`, the kit's `StatusLine`) reads `The photo moves inside its frame. Drag a corner to size it` (kit 357 × 28 at 1440 × 900), painted, and stays while crop is on, also after the wheel and with a corner held.
- [x] **M307**: crop's `po-crop-corner`, `po-crop-hit` and `po-crop-line` are screen px at every zoom: corner 9 ±0.5, hit 15 ±0.5, corner ink line 1.5, the photo's edge line 1 px on screen, at Fit and at 160 % (as the frame's 2 px line and 9 × 9 handles).
- [x] **M308**: `Place photo…` (frame menu row and the Photo panel's button) shows the tray with its tiles, the status line `Click a photo in the tray for this frame. Esc leaves it empty` (painted); a tile click places the photo; Esc ends it and hides the tray again, the frame still picked (panel `Photo`, not `Spread`). The PR body lists every caller of the place path.
- **Browser check:** new `e2e/polka-crop-place.spec.ts` (status text + box during crop and place, crop part sizes at Fit and 160 %, Esc keeps the frame picked, paint of both lines and the corner); the e2e specs that `git grep -l` finds for `po-crop-`.

## Done when

At 1440 × 900 the three Musts above hold; typecheck, deps, knip, lint, stryker ≥ 85 on touched files and `pnpm test:e2e:changed:quiet` green.

Hard nos: no edits to `uikit/**`, `src/polka/cover/**`, `src/polka/editor/spread/SpreadHost.tsx`, `src/polka/editor/design/select/**`, `src/core/**`, `src/polka/editor/tray/trayPhotos.ts` (lane boundaries). D8: no interface size. D9: never raise missing Cyrillic.

## Done note

Crop's parts read an own `--po-crop-px` (1 px; Design's `CropInDesign` hands down the kit stage's `--pk-px`), so corners, hits and lines are screen px at every zoom. `DesignStatus` (kit `StatusLine`) in Design's table says `MOVING` while crop is on and `PLACING` / `REPLACING` while a frame waits for its photo; `usePlaceTray` shows the tray for the choosing and hides it again; the choosing's Esc is read in the capture phase, so Select's Esc keeps the frame picked.
