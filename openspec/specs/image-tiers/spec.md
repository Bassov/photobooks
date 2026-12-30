# image-tiers Specification

## Purpose

Chooses disposable preview bytes for the pasteboard without putting original photos in the page. Interactive sizes are a filmstrip thumbnail and one working pasteboard preview.

## Requirements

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

### Requirement: Progressive thumb then working preview

While the covering working step is not yet decoded for display, a filled frame MUST show the best available lower source already on hand (a lower working step, else the filmstrip thumb) and MUST NOT render as an empty placeholder solely because the covering step is still loading. After a step finishes decode, the frame MUST switch to it without an empty flash; a drop onto a frame MUST NOT show an image with zero natural width between tiers.

#### Scenario: Thumb shows before working decode

- **WHEN** the working preview URL is not ready and a filmstrip thumb URL exists
- **THEN** the frame shows the thumb instead of a blank placeholder

#### Scenario: Working preview replaces the provisional source

- **WHEN** the covering step finishes decode while a thumb or a lower step is shown
- **THEN** the frame switches to it without an empty flash

### Requirement: Cover photo uses the working preview

The cover front photo and the endpaper photo on the editor canvas, and the cover in Preview, SHALL go through the same tier display as filled frames: thumb first, then the decoded 1280 working preview (worker encode, decode-before-swap). The spreads-panel cover and endpaper rows stay thumb-only. The library book card cover SHALL use the cached 1280 working preview for its photo when present, else the thumb.

#### Scenario: Cover sharpens like a page frame

- **WHEN** a photo larger than the thumb edge is dropped on the cover front
- **THEN** the cover image has the same natural width as a page frame's working preview of that photo, and the library tile shows that same 1280 working preview width

#### Scenario: Endpaper sharpens like a page frame

- **WHEN** an endpaper with a photo is selected on the canvas
- **THEN** both endpaper pages show the 1280 working preview (`data-tier="1280"`) once it is decoded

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

### Requirement: Working preview encode stays off the main thread

A missing working preview MUST be encoded in a worker from the session file. For JPEG sources, when `ImageDecoder` exists and supports `image/jpeg`, the worker MUST read only a bounded head (≤64 KiB) for SOF size and EXIF orientation and decode the streamed file with `ImageDecoder` at a reduced desired size that still covers the target long edge (no full-file body read unless the body is returned for library seed); the EXIF transform MUST be applied exactly once (by the decoded frame or by hand, never both). Other formats, a missing `ImageDecoder`, or a failing decode MUST fall back to `createImageBitmap` (with resize when supported). The main thread MUST NOT decode or resize the original to produce that preview. When both the filmstrip thumbnail and the working preview are missing for the same original, the worker MUST decode the original at most once and produce both disposable tiers in that job.

#### Scenario: Missing preview is encoded in the worker

- **WHEN** the working preview is not cached and a session file exists for the asset
- **THEN** the preview bytes are produced by the photo worker at long edge 1280

#### Scenario: One decode yields thumb and working preview

- **WHEN** both thumb320 and working-preview-1280 are missing and a dual-tier encode runs
- **THEN** the original is decoded once and both tiers are produced from that decode

#### Scenario: JPEG decodes at reduced scale

- **WHEN** the worker encodes thumb320 for a 6000x4000 JPEG and `ImageDecoder` supports JPEG
- **THEN** it decodes a frame at a reduced scale no smaller than the target, does not read the full file body, and the thumb long edge is 320

#### Scenario: Oriented once

- **WHEN** a JPEG with EXIF orientation 3, 6 or 8 is decoded by `ImageDecoder`
- **THEN** the thumb and working preview are upright (not unrotated and not rotated twice)

#### Scenario: Fallback when ImageDecoder fails

- **WHEN** `ImageDecoder` is missing or throws for a JPEG, or the source is PNG / WebP / HEIC
- **THEN** the worker decodes with `createImageBitmap` as before

### Requirement: Decode before swap

While a camera gesture is active, a frame that already shows an image MUST keep that image source. After the gesture settles, the system MUST finish decoding the working preview before replacing the displayed source, and MUST NOT flash an empty placeholder in between.

#### Scenario: Gesture keeps the current source

- **WHEN** a zoom gesture is in progress on a frame that already shows an image
- **THEN** that frame's image source does not change

#### Scenario: Swap waits for decode

- **WHEN** a new working preview is ready after the gesture settles and its decode has not finished
- **THEN** the frame still shows the previous image

### Requirement: Cancelling a preview job does not abort import

Cancelling a working-preview job or a queued off-screen thumb job MUST NOT abort an in-flight gallery import batch. Leaving now drops queued thumb jobs; an in-flight thumb320 job finishes and its result is kept. Per-asset abort MUST allow re-enqueue when the asset re-enters the now set without a hot thumb.

#### Scenario: Import still completes

- **WHEN** a working-preview request is cancelled while an import of files is still running
- **THEN** that import still completes

#### Scenario: Scroll-out cancel can retry

- **WHEN** a queued thumb job is aborted because the asset left the now set and later re-enters it without a hot thumb
- **THEN** a new now-priority encode is queued

#### Scenario: In-flight thumb survives scroll-out

- **WHEN** an asset leaves the now set while its thumb320 decode is in flight
- **THEN** the decode result is kept rather than discarded

### Requirement: Session files stay out of the book

Files kept so previews can be encoded MUST NOT be stored in the book document.

#### Scenario: Serialized book has ids only

- **WHEN** a photo has been imported and a working preview has been generated
- **THEN** the serialized book references the asset by id and does not contain the file

### Requirement: Preview bytes use derived cache when identity is complete

When an asset has complete durable identity (`sourceRootId`, `relativePath`, `byteSize`, `mtimeMs`), the system SHALL persist generated working-preview bytes in the derived cache under the identity digest and the working-preview preset id, and SHALL attempt to hydrate a missing hot object URL from the derived cache before encoding from the session file. When identity is incomplete, preview caching MUST remain memory-only (hot object-URL LRU) without writing fabricated keys. Whole-file `contentHash` MUST NOT be required for put or hydrate. Thumb320 generation for filmstrip MUST prioritize visible and book-used assets; remaining identity-complete gallery entries (JPEG and HEIC/HEIF included) SHALL get thumb320 from the idle background warm lane, stored under the identity digest so each file version is encoded once; an existing derived-cache thumb is detected by an existence check without reading it. Working-preview-1280 for JPEG and HEIC/HEIF sources stays on demand: it MUST NOT be encoded in the background while outside visible ∪ book-used; entering that set queues encode at now priority. Bulk/prefetch import MUST encode thumb320 only and MUST defer working-preview-1280 until placement, pasteboard need, or a later dual-tier/idle job. A temporary EXIF embedded JPEG thumbnail (from a head pass) is not a derived-cache tier and MUST NOT be written under thumb320 or working-preview preset ids. New tier encodes MUST use `image/webp`; existing derived-cache rows with other MIME types MUST still hydrate for display.

#### Scenario: Identity-complete asset hydrates working preview from derived cache

- **WHEN** the hot working-preview URL is missing, the asset has a complete identity, and the derived cache already holds the working-preview preset for that identity digest
- **THEN** the system publishes a hot object URL from the cached bytes without encoding the original again

#### Scenario: Identity-complete asset stores working preview after encode

- **WHEN** the working preview is encoded for an asset that has a complete identity
- **THEN** those preview bytes are put into the derived cache under the identity digest and the working-preview preset id as `image/webp`

#### Scenario: Legacy JPEG derived-cache row still hydrates

- **WHEN** DerivedCache holds a working-preview or thumb preset whose stored MIME is `image/jpeg`
- **THEN** hydrate publishes a hot object URL from those bytes without requiring a WebP re-encode first

#### Scenario: Incomplete identity skips derived cache

- **WHEN** the working preview or thumb320 is encoded for an asset without complete identity
- **THEN** the system does not put a derived-cache entry under a fabricated key

#### Scenario: Idle gallery entries warm after visible ones

- **WHEN** many gallery assets are placeholders and only a subset are visible or book-used
- **THEN** thumb320 encode runs for the visible/book-used subset first and the rest are warmed in idle time afterwards

#### Scenario: Warm lane skips stored thumbs

- **WHEN** an identity-complete asset already has a derived-cache thumb320 (e.g. after reload)
- **THEN** the warm lane does not read or encode it again

#### Scenario: Idle JPEG or HEIC never background-encodes the working preview

- **WHEN** a JPEG or HEIC/HEIF asset is only an off-window unused placeholder
- **THEN** no working-preview-1280 encode job is queued for it until it becomes visible or book-used

#### Scenario: Bulk import defers working-preview-1280

- **WHEN** a bulk/prefetch import encodes a gallery thumb for an asset that is not yet needed on the pasteboard
- **THEN** the job produces thumb320 only and does not encode working-preview-1280 in that job

### Requirement: Disposable tiers encode as WebP

Newly encoded filmstrip thumbnails and working previews MUST be `image/webp` (quality about 0.8). Source MIME MUST NOT force JPEG output for new encodes.

#### Scenario: JPEG source yields WebP tiers

- **WHEN** a JPEG original is dual-tier encoded
- **THEN** both thumb320 and working-preview buffers report `image/webp`

### Requirement: Decode pool raises concurrency during import

While a gallery import is running, the decode worker pool MAY use a higher concurrency cap (target 6–8) than the idle/browse cap. Under longtask or memory pressure the effective limit MUST still back off (half / floor 1). Idle/browse MUST keep the safer lower cap. With lazy JPEG, most decode work is deferred until visible ∪ book-used; the import ceiling still applies to work that runs while import UX is active (including visible promotes during that window).

#### Scenario: Import concurrency exceeds idle

- **WHEN** import is running and there is no memory/longtask pressure
- **THEN** the effective decode slot limit is higher than the idle/browse cap and at most the import-time maximum

#### Scenario: Pressure still backs off

- **WHEN** decode reports memory or longtask pressure during import
- **THEN** effective concurrency drops per the existing backoff rules (memory → 1; longtask → half, floor 1)

### Requirement: The open book's thumbnails stay while it is open

The hot thumbnail cache (byte budget 128 MB) SHALL keep the thumbnails of the photos the open book places (pages, cover, endpapers) past every other: over the budget, thumbnails of photos the book does not place and no mounted tile shows leave first, and the book's own leave (oldest first) only when they alone pass the budget. While the book is open, the object URL of each of its thumbnails MUST stay the same once made, with no cell drawn; it is released once the photo leaves the book or another book opens. The whole book SHALL read its cells' thumbnails one drawn window ahead above and below, without drawing those cells. That read, and a drawn whole-book cell's, MUST only take a hot thumbnail or the DerivedCache's: a thumbnail the DerivedCache does not hold is not decoded from the file by it (the tray's tiles and lanes make it), so a book edit never decodes the book's photos or writes their decoded size.

#### Scenario: A book edit decodes no photo of the whole book

- **WHEN** the whole book is open, its cells' thumbnails are not in the DerivedCache and a print shop is picked
- **THEN** no photo of a cell is decoded for its thumbnail and no photo's recorded pixel size changes, so the tray's low-res marks follow the shop alone

#### Scenario: The tray's thousands never push the book's thumbnails out

- **WHEN** a book of 120 pages from a folder of 5,000 photos is open and the tray's thumbnails fill the budget
- **THEN** every thumbnail the book places stays hot, and scrolling the whole book down and up again shows each photo in view in every frame with no read or write of the DerivedCache

#### Scenario: A cell drawn again shows the same picture

- **WHEN** a whole-book cell leaves the drawn rows and comes back after the URL release delay
- **THEN** its photos get the same object URLs as before, so the browser shows the picture it already decoded
