## MODIFIED Requirements

### Requirement: Cover PDF page

The PDF worker's `cover` request SHALL paint one PDF page of the book's cover sheet (`coverGeometry`, effective profile), titled with the book title and streamed as chunks, then `done { bytes, skipped }` or `failed`. With marks the boxes SHALL be `sheetBoxes(sheetW, sheetH, coverBleedMm, true)` with 8 crop marks and 4 spine fold marks (x = spine edges, outside the bleed); without, MediaBox = BleedBox = TrimBox = the sheet and no marks. Paint order: `backFill` over the bleed box; the front photo (original bytes, EXIF orientation, ICC as the interior) placed by the canvas's `coverPhotoRect`, grown about its anchor to cover the front bleed and clipped to it; back, spine (rotated by direction, cut with "…" past trim height − 2 × safe) and front title texts in the book fonts, empty text drawn as nothing; marks. A missing front photo SHALL be reported in `skipped` and leave the cloth. With `cover.style.design` the front SHALL be painted from `coverFront` (`src/core/coverDesign.ts`): the photo (none for `type`) and the white bands in its boxes, an edge on the board's top, bottom or outer edge grown over the wrap and the bleed; the title in the book's family at the design's size, weight, tracking, case and lines, in `titleInk`; the spine set by `fitSpine` in `stampOn(backFill)`. With no `design` the bytes SHALL be today's.

#### Scenario: A5 cover boxes

- **WHEN** an A5 book with 20 pages on the generic profile is painted with marks
- **THEN** the TrimBox is 958.11 × 680.31 pt at (22.68, 22.68), the BleedBox 975.12 × 697.32 pt, the MediaBox 1003.46 × 725.67 pt; with marks off all three are 958.11 × 680.31 pt at 0

#### Scenario: Band design prints the screen's boxes

- **WHEN** an A5 book with a front photo and `design: 'band'` is painted
- **THEN** the photo clip and the white band meet the front board at `coverFront`'s boxes within 0.5 mm, and the title is set in `#121311`
