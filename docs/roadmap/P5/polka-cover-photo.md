# polka-cover-photo

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-photo
Status: done

## Scope

P34d of `rd-prod-w5` (spec §5 P34d, Musts Y1–Y4; the Kit → Product row "The cover's photo"; line 367, P13's carry
layer over the Cover; `rd-prod-w2` X4, the review row `cover`). D8 override: no interface size. D9: book faces stay
Inter, Lora. On the new editor's Cover screen the front's photo is selected, moved, zoomed, turned, replaced and
removed, and a tray photo carried to the front becomes the cover's photo. UI ref `uikit#/feature/cover-editor`
(the kit's `CoverPhotoView`, `useCoverPhoto`; C7, C8).

Design note: the kit's `CoverPhotoView` is not on the Cover door (`COVER_MODULES` holds it back: T6, its closure
reaches `book/SpreadPaper/paperSrc` through `PhotoInFrame`), and the door and `check-polka-tree.mjs` are off limits.
So `CoverPhotoHost` draws the kit's look itself in the kit's `pk-coverphoto*` classes with the kit's values (2 px
ink ring around the whole front, no handles, the frame's `PhotoBar` from `kitFrame.ts` without `Caption`, centred
12 px under the front's top) and puts it in the door's `CoverPhotoSlot`. The geometry is the engine's: a drag is
`cropMath.panCrop` on the trim's box, a zoom is the crop's zoom, Rotate is `photoRotate.turnedCrop`. The kit gap
goes in the PR body.

- [ ] `src/polka/cover/useCoverPhoto.ts` (+ test): select / let go (Esc, a press on the back, spine or table), a
      drag and a zoom → `setCoverCrop` with one gesture key (one `Crop photo` step), `Rotate` → `setCoverCrop`
      `turn`, `Replace` → `state/replace` (a cover target) then `setCoverPhoto`, `Remove` (or Del) →
      `removeCoverPhoto` + the kit's toast `Photo removed from the cover` with `Undo`, focus on the empty front.
- [ ] `src/polka/cover/CoverPhotoHost.tsx` (+ test, `coverPhoto.css`): the kit's selection (ring, key, bar) in
      `CoverPhotoSlot`; a missing file selects with Replace and Remove only.
- [ ] `src/polka/cover/useCoverDrop.ts` (+ test): the front is a drop place of `state/carry` (lit `data-target`);
      a release on it → `setCoverPhoto`; a front saved as _Type only_ takes none.
- [ ] `src/polka/cover/coverModel.ts`: the kit crop is the engine's crop window (zoom, move, turn) on the trim.
- [ ] `src/polka/editor/state/replace.ts`: a cover target; `choose` → `setCoverPhoto`.
- [ ] `src/polka/cover/CoverScreen.tsx`: the slot, the drop and P13's `CarryLayer` over the Cover.
- The photo bar has no `Caption` (hand-off 7). A photo on the cover carries no tick in the tray (P10, unchanged).
- **Browser check:** `e2e/polka-cover-photo.spec.ts`: Y1 "Photo selected" (ring and bar rects, painted), "Replace"
  (a tray tile replaces the photo), "Photo removed" (toast painted, Undo brings it back), "Photo carried to the
  front" (lit front, the drop sets the photo; no tray tick); Y2 a drag is one step, Ctrl Z restores it and keeps the
  photo selected; Y3 a missing file: the kit's triangle, Replace and Remove only; the review has one row `cover`;
  Y4 after Remove the focus is on the empty front, not `body`.

Lane boundaries: the files above, `e2e/polka-cover-photo.spec.ts`. Off limits: `uikit/**`, `src/polka/kit*.ts`,
`scripts/check-polka-tree.mjs`, `src/core/**`, `src/editor/**`, `state/view.ts`, `state/toasts.ts`,
`state/carry.ts`, `vite.config.ts`, `slots/*.tsx`, `src/polka/editor/missing/**`, `src/polka/editor/spread/**`
(import only), `EditorScreen.tsx`, `plan/PlanHost.tsx` (so the whole book's cell note `cover photo missing`, the
kit's `coverNote`, waits for a PlanHost item: PR body).

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, changed unit tests green, stryker ≥85 on own
  files.
- `e2e/polka-cover-photo.spec.ts` green; `pnpm test:e2e:changed:quiet` green.
- Y1–Y4 each work as written or are listed in the PR body with why.
