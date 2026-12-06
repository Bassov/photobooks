# rd-book-tray-remove

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-tray-remove
Status: done

## Scope

Redesign program stage `rd-book`, item B15 (Owner 2026-12-05): removing photos from the tray in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` 4.9 (`02i`, `33` row 2) and the Designer spec `rd-book` (§3 rows `TileCross`, `RemovePhotosDialog` and the tile lift; §4.9; §6 B15; §7 B15). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). Folder access is B16, the making B17; B14's review row reuses the dialog. `pages/rd-book.ts` is not edited (TP01–TP04 turn built through its glob).

- [x] `book/TileCross/` (`.tsx`, `.css`): 18 × 18 at 3 px from the tile's top right, radius 5, ink 78 % (ink under the pointer), the cross 10 px `--on-ink`; tooltip `Remove from the book` with the key `Del`; on the tile under the pointer only (it lifts 3 px in 120 ms), never while Replace is on, the folder is read or a photo is carried
- [x] `book/RemovePhotosDialog/` (`.tsx`): the plain dialog, 400 wide; several: `Remove 3 photos from the book?` / `2 of them are in frames, on pages 1–2 and 3–4. Those frames will be empty. The files stay in 2026-02 Oahu.` / `Cancel`, `Remove photos` (ink); one: `Remove this photo from the book?` / `It is in a frame on pages 1–2. That frame will be empty. The file stays in 2026-02 Oahu.` / `Remove photo`; exported for B14
- [x] The Tray's removing hook (`onRemove`, `leaving`): the cross removes its tile, Del removes the tiles picked (or the focused one); leaving tiles close up in 240 ms
- [x] `book/demo/` (a hook and a demo of its own): photos in no frame leave at once with the toast `3 photos removed from the book` (no `Undo`, spec 4.9); any in a frame: the dialog asks first, Cancel changes nothing, confirming empties their frames in the whole book
- [x] Scenarios TP01 `Tile under the pointer`, TP02 `Unplaced photos removed`, TP03 `Three photos, two in frames`, TP04 `One photo in a frame` under `book/scenarios/tray-photos/`
- [x] `e2e/kit-next-book-tray-remove.spec.ts`
- **Browser check:** `/uikit/next/#/full/tray-photos?scenario=Tile%20under%20the%20pointer` at 1440 × 900: hover a tile: it lifts 3 px and shows the cross; on the cross the tooltip `Remove from the book` `Del`; click it: the tile closes up and the toast says `1 photo removed from the book`. `?scenario=Three%20photos%2C%20two%20in%20frames`: the dialog 400 wide with both lines; Cancel leaves the three picked; Del again and `Remove photos` empties two frames in the whole book
- **Done when:** `e2e/kit-next-book-tray-remove.spec.ts` green: lift and cross (≤ 0.5 px, colours exact); tooltip with `Del`; unplaced leave in 240 ms (animation timing) with the toast and no `Undo`; both dialogs' words, 400 wide, `Remove photos` ink; Cancel changes nothing (checked by paint once); existing `e2e/kit-next-book-*.spec.ts` and `kit-next-frame-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
