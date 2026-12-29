## MODIFIED Requirements

### Requirement: Thumbnail plus a working ladder by device pixels

The system SHALL use a filmstrip thumbnail (long edge 320) and a working pasteboard ladder of 1280 and 2560 long edge. A filled frame SHALL request the smallest working step at least its on-screen long edge × device pixel ratio (camera zoom and crop included), and 2560 above that; it MUST stay on 1280 when the source long edge is known and at most 1280, and a step MUST NOT be encoded larger than its source. A filled frame whose drawn picture the 320 px thumbnail covers at the screen's density (its on-screen long edge × device pixel ratio, crop included, at most 320) MUST request no working step: it draws the thumbnail, and no working step is encoded, written to or read from the DerivedCache for it. Jobs above 1280 MUST rank below 1280 jobs, and a released frame aborts its in-flight job. An asset drag SHALL start the 1280 step on dragstart and the hovered frame's step before the drop. Original image bytes MUST NOT be placed in the document DOM. The 640 step MUST NOT be encoded or selected.

#### Scenario: Pasteboard always requests the working preview

- **WHEN** a filled frame drawn past the thumbnail's 320 device px needs a zoom/preview source
- **THEN** the chosen tier is a working step (1280 or 2560), never the thumbnail size

#### Scenario: A cell the thumbnail covers asks for no working step

- **WHEN** a whole-book cell draws a photo 215 CSS px long at device pixel ratio 1
- **THEN** it shows the 320 px thumbnail and requests no 1280 or 2560 step, and scrolling past it again posts no photo job and no DerivedCache tier read or write

#### Scenario: Normal screens stay on the working preview

- **WHEN** a frame is 900 CSS px on its long edge at device pixel ratio 1, or 300 CSS px at ratio 2
- **THEN** the chosen working tier is 1280

#### Scenario: HiDPI frames use the 2560 step

- **WHEN** a frame is 900 CSS px on its long edge at device pixel ratio 2 and the source is larger than 1280 px or of unknown size
- **THEN** the chosen working tier is 2560, and a 2000 px source yields a preview no larger than 2000 px

#### Scenario: Filmstrip uses the thumbnail size

- **WHEN** a gallery card needs a thumbnail
- **THEN** the encode long-edge cap is 320

### Requirement: Tier object URLs stay bounded

Working-preview object URLs MUST live in a cache bounded in encoded bytes, not in a count of pictures: one screen of the largest supported window (2560 × 1300 CSS px at device pixel ratio 1.5) twice, at 2 bytes per device px. Past the bound the least recently used preview leaves and its URL MUST be revoked; a preview a mounted reader holds MUST NOT leave for one no reader holds (it leaves once let go), and the preview just published stays. The system MUST publish at most one new preview object URL per animation frame. An evicted or replaced object URL that a document element still references (`src`, `srcset` or inline `style`) MUST NOT be revoked until no element references it; the cache entry still leaves at once, so the cache bound is unchanged.

#### Scenario: Eviction revokes the URL

- **WHEN** the cache exceeds its byte bound and an older preview no reader holds is evicted
- **THEN** that preview's object URL is revoked

#### Scenario: A held preview outlives newer free ones

- **WHEN** the oldest preview is held by a mounted reader and newer previews no reader holds push the cache past its byte bound
- **THEN** the newer free previews leave and the held one keeps its URL until its reader lets it go

#### Scenario: A URL on screen outlives its eviction

- **WHEN** an evicted preview's object URL is still the `src` or a `srcset` candidate of a mounted image
- **THEN** the URL is not revoked while that image references it, and is revoked after the image drops it

## ADDED Requirements

### Requirement: The open book's thumbnails stay while it is open

The hot thumbnail cache (byte budget 128 MB) SHALL keep the thumbnails of the photos the open book places (pages, cover, endpapers) past every other: over the budget, thumbnails of photos the book does not place and no mounted tile shows leave first, and the book's own leave (oldest first) only when they alone pass the budget. While the book is open, the object URL of each of its thumbnails MUST stay the same once made, with no cell drawn; it is released once the photo leaves the book or another book opens. The whole book SHALL read its cells' thumbnails one drawn window ahead above and below, without drawing those cells.

#### Scenario: The tray's thousands never push the book's thumbnails out

- **WHEN** a book of 120 pages from a folder of 5,000 photos is open and the tray's thumbnails fill the budget
- **THEN** every thumbnail the book places stays hot, and scrolling the whole book down and up again shows each photo in view in every frame with no read or write of the DerivedCache

#### Scenario: A cell drawn again shows the same picture

- **WHEN** a whole-book cell leaves the drawn rows and comes back after the URL release delay
- **THEN** its photos get the same object URLs as before, so the browser shows the picture it already decoded
