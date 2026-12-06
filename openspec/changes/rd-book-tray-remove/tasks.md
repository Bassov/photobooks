## Implementation

- [x] 1. `book/TileCross/` (`.tsx`, `.css`): 18 × 18, 3 px in, radius 5, ink 78 % / ink under the pointer, 10 px `x` in `--on-ink` (e2e `TP01`, `the real pointer`)
- [x] 2. `book/RemovePhotosDialog/RemovePhotosDialog.tsx`: `removeWords()` (one and several) and the dialog (`tone="loss"`) (e2e `TP03`, `TP04`)
- [x] 3. `frame/Tray/`: `onRemove`, `cross`, `leaving`, `hovered`; the cross portalled into the hovered tile's cell with its `Del` tooltip; Del on the strip; the 240 ms close-up (e2e `the cross removes…`, `Del on three picked tiles…`)
- [x] 4. `book/demo/useTrayRemove.ts` + `TrayRemoveDemo.tsx`: unplaced leave with the toast, placed ask first, confirm empties frames (e2e `Del on three picked tiles…`)
- [x] 5. Scenarios TP01–TP04 in `book/scenarios/tray-photos/01-tray-remove.ts`
- [x] 6. `e2e/kit-next-book-tray-remove.spec.ts`: every §6 B15 check line (7 tests green)

## Manual test scenarios

1. `#/full/tray-photos?scenario=Tile%20under%20the%20pointer`: hover a tile, then its cross: lift, cross, tooltip `Remove from the book` `Del`; click: the tile closes up, toast `1 photo removed from the book`.
2. `?scenario=Three%20photos%2C%20two%20in%20frames`: the dialog's words; Cancel: three still picked, nothing gone; Del, `Remove photos`: two frames empty in the whole book, toast.
3. `?scenario=One%20photo%20in%20a%20frame`: the one-photo words and `Remove photo`.

OK 1–3: walked by the real-pointer e2e `e2e/kit-next-book-tray-remove.spec.ts` (7/7, paint probe on the cross in TP01); `pnpm agent manual-qa` cannot drive the kit, so the kit's `uikit:qa:quick` (63/63) stands beside it.
