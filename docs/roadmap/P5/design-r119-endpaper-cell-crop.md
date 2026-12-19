# design-r119-endpaper-cell-crop

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r119-endpaper-cell-crop
Status: done

## Scope

- [ ] **M336** (Designer parity rd-prod-w5 p5, spec §7 P36a): in the Whole book, the front and back endpaper cells show the endpaper sheet's own crop (zoom + move), as the kit's `EndpaperImage` does: the picture box over the cell equals the sheet's picture box over the sheet to 0.001 (150 % moved, 400 %). The cell draws the sheet's `SheetImage` (moved out of `EndpaperScreen.tsx`) with `sheetOf`'s crop (`kitCrop`), so both read one helper. M332 numbers (#1389) unchanged.
- **Browser check:** e2e `polka-cover-photo-paint.spec.ts` M336 (the sample trip: its tray thumbs fill the cells' thumb cache) at 1440 × 900: set the sheet's crop to 150 % moved and 400 %, compare both cells' picture box ratios with the sheet's.
