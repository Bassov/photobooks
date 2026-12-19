# layout-geometry Specification

## Purpose

Defines pure layout geometry for photobooks: template frame generation on the layout grid, spread resolution for painters, document ops for gallery and placements, and placement selectors — without UI or platform I/O.

## Requirements

### Requirement: Layout templates on the grid

The system SHALL provide a template catalog — full-bleed, one-per-page, 2-up, 4-grid, two-portraits, landscape-two-portraits, hero-two, hero-grid, panorama, three-across, framed-single, offset-pair, and contact sheets `contact-CxR` (C 1..5, R 1..4) — each generating frames in millimeters. Spread coordinates originate at the top-left trim corner. Effective layout grid is the spread override when present, otherwise the book-level grid. Applying a template SHALL replace frames, set `templateId`, rebind `assetId`/crop by frame index order, preserve existing frame ids by index (mint only for extras; drop unused ids), and use these layouts: full-bleed is one frame from `(-bleed,-bleed)` sized to spread width/height plus twice bleed on each axis; one-per-page is one margin-inset frame per page (left/right halves on two-page spreads); 2-up is two equal columns in the whole-spread margin-inset box separated by the column gutter; 4-grid is a 2×2 grid in that same box using column and row gutters; two-portraits is a centered 3:4 frame per page on two-page spreads (two side by side on one-page spreads); landscape-two-portraits is a 3:2 landscape frame in the left page box and two 3:4 frames side by side in the right page box (top half / bottom half on one-page spreads); a contact sheet is a C×R grid per page in that page's margin-inset box using column and row gutters, page by page, row-major. The kit layouts use the left / right halves (the page content boxes on two-page spreads; the content box split by the column gutter on one-page spreads): hero-two is the left half plus the right half split into two rows by the row gutter; hero-grid is the left half plus a 2×2 grid in the right half; panorama is a centered 7:2 frame in the whole-spread content box; three-across is three centered squares in three gutter-separated columns of that box; framed-single is the right half; offset-pair is the top 70% of the left half and the bottom 70% of the right half.

#### Scenario: Full-bleed covers trim plus bleed

- **WHEN** the full-bleed template is applied to a spread with bleed B and spread width W and height H
- **THEN** the spread has one frame with rect `{ x: -B, y: -B, width: W + 2B, height: H + 2B }`

#### Scenario: One-per-page on a two-page spread

- **WHEN** one-per-page is applied to an interior (two-page) spread
- **THEN** the spread has exactly two frames, each margin-inset within its page half

#### Scenario: 2-up uses whole-spread columns

- **WHEN** 2-up is applied to a two-page spread
- **THEN** the spread has exactly two frames as equal columns across the whole margin-inset content area (not one frame per page)

#### Scenario: Template switch keeps photos by index

- **WHEN** a spread with placed assets applies a different catalog template
- **THEN** frames receive prior placements by ascending index until one side is exhausted

#### Scenario: 4-grid aligns to margins and gutters

- **WHEN** the 4-grid template is applied
- **THEN** four frames fill the margin-inset content area as a 2×2 grid using column and row gutters from the effective layout grid

#### Scenario: Contact sheet fits the margins

- **WHEN** `contact-3x4` is applied to a two-page spread
- **THEN** the spread has 24 frames, all inside the page margin boxes and non-overlapping

#### Scenario: Kit layouts stay inside the margins

- **WHEN** hero-two, hero-grid, panorama, three-across, framed-single or offset-pair is applied to a one- or two-page spread
- **THEN** the spread has 3, 5, 1, 3, 1 or 2 frames respectively, all inside the margin-inset content area and non-overlapping

### Requirement: Slot aspect classes and best template

The system SHALL classify each template slot as portrait, landscape, or square from its frame geometry (square within 5% of 1:1), classify photos the same way from pixel size and EXIF orientation, and provide a pure best-template function that, given a spread and photo classes in order, returns the catalog id with the fewest class mismatches, then fewest empty slots; no photos yields one-per-page, ties go to catalog order (specific templates first), and too many photos yield `contact-5x4`. The list of layouts that suit SHALL be that ranking in order, the best template first, with layouts whose slots match within 1 % of the spread merged into the earlier; Shuffle SHALL give the next of that list after the current layout, wrapping, and the first when the current is not in it.

#### Scenario: Two portraits

- **WHEN** best template is requested for two portrait photos on a two-page spread
- **THEN** the result has two portrait slots and no empty slots

#### Scenario: Shuffle walks the list once

- **WHEN** Shuffle is pressed as many times as layouts suit, starting from the first
- **THEN** every suiting layout is shown once and the last press returns to the first

### Requirement: Resolve spread for painters

The system SHALL resolve a spread into a flat list of items (frame id, rect in mm, optional asset id, optional source crop rect in normalized source space, z-order, rotation) plus derived page cut lines. First and last spreads SHALL be one page wide (trim width); interior spreads SHALL be two pages wide (twice trim width). One-page spreads SHALL have no page cuts; two-page spreads SHALL expose a vertical cut at trim width. Rotation SHALL come from the frame `rotationDeg` (see Resolve exposes frame and photo rotation). When an item has an asset id, source crop rect SHALL be derived from cover-fit of the asset aspect into the frame rect combined with the frame crop (default crop is cover at zoom 1, center 0.5/0.5). When the frame `fit` is `fit`, the window SHALL instead contain the whole image (larger than the image on one axis, centered, so the photo is letterboxed). Aspect ratio SHALL come from a caller-supplied lookup defaulting to 1 when omitted. Structural resolve data (frame geometry, z, page cuts) for the same spread object, book settings identity, spread index, and spread count MAY be memoized; source crop rects MUST be recomputed from the current aspect lookup on every call. Memo MUST invalidate when move/add/remove changes a spread's page role.

#### Scenario: Interior spread has a center cut

- **WHEN** a book has at least three spreads and the middle spread is resolved
- **THEN** the result includes a vertical page cut at the trim width

#### Scenario: Empty frame has no source crop

- **WHEN** a frame has no asset id
- **THEN** the resolved item omits source crop rect

#### Scenario: Aspect lookup changes crops without new spread identity

- **WHEN** the same spread is resolved twice with different aspect lookups for a placed asset
- **THEN** source crop rects differ according to the lookups while frame rects stay the same

### Requirement: Gallery and placement ops

The system SHALL expose pure document ops that return a new book: add asset ids to the gallery (and assets map), remove from gallery cascading all placements of that asset, place an asset into an empty frame, replace a filled frame's asset, unplace a frame, swap two frames' placements (or move when the target is empty), apply a catalog template, and add / remove / move spreads. Place on an already-filled frame MUST not overwrite (no-op or typed failure); replace is the overwrite path. Add-spread SHALL insert at a given index or append and apply a catalog template: an optional validated `templateId` selects the template, defaulting to one-per-page, so the new spread has empty margin-inset frame(s) for its page count and that `templateId`. When add-spread changes the page count of an existing spread that stores a catalog template id, the system MUST re-apply that template so the spread's frames match the new page count. Ops MUST preserve referential invariants (no dangling asset refs; every placed asset remains in the gallery). Removing the last remaining spread MUST be refused (book unchanged or typed failure). Unchanged spreads MUST keep object identity (structural sharing).

#### Scenario: Remove from gallery clears placements

- **WHEN** an asset placed on one or more frames is removed from the gallery
- **THEN** those frames no longer reference the asset and the asset is absent from gallery and assets

#### Scenario: Place into empty frame

- **WHEN** place is applied to an empty frame with a gallery asset
- **THEN** the frame references that asset id

#### Scenario: Place on filled frame does not overwrite

- **WHEN** place is applied to a frame that already has an asset
- **THEN** the frame's asset id is unchanged

#### Scenario: Swap two filled frames

- **WHEN** swap is applied between two frames that each have an asset
- **THEN** their asset ids (and crops) are exchanged

#### Scenario: Add spread applies one-per-page by default

- **WHEN** add-spread appends to a one-spread book without a `templateId`
- **THEN** the new last spread has `templateId` one-per-page and empty frame(s) matching one-per-page for a one-page spread

#### Scenario: Add spread applies an optional templateId

- **WHEN** add-spread appends with a validated catalog `templateId` such as 4-grid
- **THEN** the new last spread has that `templateId` and empty frame(s) matching that template for its page count

#### Scenario: Add spread re-applies template when page role changes

- **WHEN** add-spread appends to a three-spread book whose last spread stores a catalog template
- **THEN** the former last spread, now interior, has frames matching that same template for a two-page spread, and the new last spread has `templateId` one-per-page with empty frame(s) for a one-page spread

#### Scenario: Cannot remove last spread

- **WHEN** remove-spread is applied to the only spread in the book
- **THEN** the book is unchanged (or the op reports failure) and at least one spread remains

### Requirement: Placement selectors

The system SHALL compute placement count per asset id and the ordered list of gallery asset ids with zero placements. Counters MUST NOT be stored on the document.

#### Scenario: Unplaced assets

- **WHEN** the gallery contains assets A and B and only A is placed
- **THEN** unplaced selectors include B and exclude A

#### Scenario: Placement count

- **WHEN** the same asset is placed in two frames
- **THEN** its placement count is 2

### Requirement: Free frame ops

The system SHALL expose pure ops to add an empty frame (rejected when either edge is under 5 mm; appended above existing frames), remove frames, and set one frame's rect. Each changed spread MUST drop its `templateId`; a no-op MUST return the same book. `resizeFrameKeepPhoto` SHALL set one frame's rect under the `resizeFrame` guards and recompute its crop so the photo's page placement is unchanged; in Fill, when the photo would no longer cover the frame, it SHALL scale the photo up by the minimum about the frame edge or corner opposite the moved one; in Fit there is no cover scale.

#### Scenario: Add detaches the template

- **WHEN** a frame is added to a spread bound to a template
- **THEN** the spread has no `templateId` and the new frame has the highest `z`

#### Scenario: Keep-photo resize

- **WHEN** a filled frame is shrunk from its right edge with `resizeFrameKeepPhoto`
- **THEN** the photo's page rect is unchanged and only the crop window narrows

### Requirement: Resolve exposes frame and photo rotation

A resolved item's `rotation` SHALL equal the frame `rotationDeg` (0 when absent); `rectMm` stays the unrotated rect. When the crop has non-zero `quarterTurns` the resolved item SHALL expose `photoQuarterTurns`, and the source crop rect SHALL be computed in the turned image (aspect inverted for odd turns) and mapped back to unturned source space. A non-zero crop `straightenDeg` SHALL be exposed as `straightenDeg`.

#### Scenario: Turned photo

- **WHEN** a frame crop has `quarterTurns` 1
- **THEN** the item has `photoQuarterTurns` 1 and a source crop rect inside the unit square

### Requirement: Saved layouts apply from percent slots

A saved layout SHALL be stored as slots in percent of the trim it was saved on (the image frames of a spread, top-down in z order) with that spread's page count (`pages` 1 or 2), and applied by scaling the slots to the target spread's trim, keeping photos by index and setting the spread's template id to the saved id. Applying a saved layout whose `pages` differs from the target spread's page count MUST return the book unchanged. Saved ids MUST never clash with catalog template ids.

#### Scenario: Apply a saved layout to a wider spread

- **WHEN** a single-slot two-page layout `{x 0, y 0, w 62, h 100}` is applied to a 600 × 300 mm spread holding one photo
- **THEN** the spread has one frame of 372 × 300 mm at the origin with that photo

#### Scenario: A spread layout on a single page

- **WHEN** a layout saved with `pages` 2 is applied to page 1
- **THEN** the book is returned unchanged

### Requirement: Photo ops respect locked frames

Swap, place, replace and fill ops SHALL leave a locked frame unchanged: swap with a locked frame and fill with a locked target return the same book, and fill skips locked empty frames. Swap, unplace and gallery removal SHALL change only the placement (`assetId`, `crop`, `fit`) and keep every other frame field (`locked`, `rotationDeg`, style, caption).

#### Scenario: Swap with a locked frame

- **WHEN** swap is applied between a locked filled frame and an unlocked filled frame
- **THEN** the op returns the same book; a swap between two unlocked frames keeps each frame's rotation and style

### Requirement: Text frame resolve and ops

A resolved text frame SHALL carry `text { text, styleId, align }` (defaults `caption` / `left`). Ops: `addTextFrame` (rejected under 10 × 4.5 mm; top `z`, empty static text; optional `styleId`, default `caption`, Design's Text tool passes `body`; keeps `templateId`), `editText` (optional `fitHeightMm` grows `rect.height` only, capped at the paper bottom), `setTextStyle`, `setTextAlign` (never change `rect`); image frames and unchanged values are no-ops. Photo ops SHALL leave text frames unchanged.

#### Scenario: Grow on edit stops at the paper bottom

- **WHEN** `editText` on a text frame at y 280 mm, height 14 mm on a 300 mm-high spread passes `fitHeightMm` 40
- **THEN** the frame height becomes 20 mm, and `setTextStyle` afterwards leaves the rect unchanged

### Requirement: Layouts keep text frames

Applying a built-in or saved layout SHALL lay out image frames only (photos by index among them); text frames SHALL keep rect, content and style, stay above every image frame and keep their relative order.

#### Scenario: Layout keeps the text frame

- **WHEN** a built-in or saved layout is applied to a spread holding a photo frame and a text frame
- **THEN** the text frame keeps its id, rect and content, and its `z` is above every image frame

### Requirement: Live captions

A text frame SHALL be live when its content is a template anchored (`anchorFrameId`) to an image frame of the same book spread. With a photo in the anchor, `{date}` (`capturedAt` as `D Mon YYYY`, English month table; `Z` / offset → local date; else the first `YYYY[-:]MM[-:]DD`; unparseable → empty), `{title}`, `{caption}` (no fallback to title) and `{camera}` SHALL read the photo's asset, and parts left empty after a `·` split SHALL be dropped; an anchor without a photo SHALL print `—` per photo token. In any template `{bookTitle}` (Polka's `Title` part) SHALL print the book's title (empty when it has none) whether the anchor holds a photo, an empty frame or nothing. In any template `{spread}` SHALL print the pages of the spread it is drawn on in the pager's words without `Pages` (`1`, `2–3`, a single last page `8`; empty for a spread not in the book), the same on screen, in the PDF and on the site; drawn on a master's own page it SHALL print the pages of the first spread that takes that master, or `Spread` when none does. In any template `{page}` SHALL print the number of the page the frame's middle stands on (`start + p − 1` in the book's format, roman zero and a spread not in the book → empty; `skipFirst` does not apply). `editText` SHALL keep the content type. `setTextLive` on SHALL turn the text into the template and anchor the nearest image frame (rect-to-rect mm gap, frames with a photo first, ties → lower index; no image frame → no-op); on a master it SHALL turn the text into the template with no anchor (a master holds no photo). Off SHALL store the resolved text and drop the anchor. `setTextAnchor` SHALL re-anchor to an image frame of the spread. After every op, an anchor that is not an image frame of its spread SHALL make the caption static with the text resolved before the op, in the same step, so `bad-text-anchor` never fires.

#### Scenario: Live caption follows the photo, then freezes

- **WHEN** a text `x` under a photo dated `2025:07:12 08:35:00` with title `Lake` becomes live and is edited to `{title} · {date} · {caption}`
- **THEN** it resolves to `Lake · 12 Jul 2025`; after `removeFrames` of the anchor it is static `Lake · 12 Jul 2025`, and undo restores the template and anchor

#### Scenario: Empty anchor and Make static

- **WHEN** a live `{date} · {camera}` is anchored to an empty image frame, then `setTextLive` off runs
- **THEN** it paints `— · —` and is stored as static `— · —` with no anchor

#### Scenario: Spread tag prints the pager's pages

- **WHEN** a `{spread}` text sits on the fourth spread of a six-spread book
- **THEN** the canvas, the PDF page and the site page all read `6–7`; on the first spread it reads `1` and on the last `10`

#### Scenario: Page tag follows its page

- **WHEN** `{page}` texts stand on pages 6 and 7 and a two-page spread is inserted before their spread
- **THEN** they resolve to `6` and `7`, then `8` and `9`, as the folios of those pages

#### Scenario: A master's text goes live on its own page

- **WHEN** `setTextLive` on runs for a text `{title} {spread}` on master A, whose first taking spread is pages 2–3
- **THEN** it is a template with no anchor and the master's page reads the book's title and `2–3`; a master no spread takes reads `Spread`

### Requirement: Page number folios

A parent's page numbers SHALL be two derived items `${parentId}-pn-l` / `-pn-r` (20 × 4.34 mm, `y = min(H − bottom/2 − 2.17, H − safe − 4.34)`, x per position Outer / Centre / Inner from the parent's effective margins, kept inside the safe area); the position SHALL read back from the left item's align. `setParentPageNumbers` (position or `null`) and `setPageNumbering` (start clamped 1–999, skipFirst, format) SHALL be undoable ops, and trim or grid edits SHALL re-derive the items. Page `p` (spread `⌊p/2⌋`, even → left) SHALL print `start + p − 1` in decimal or roman, and no folio when the side does not exist, the parent has no item for it, the spread hides or has copied that id, or `skipFirst` and `p` = 1. `hideParentItem` and `resetParentItem` SHALL take an item id like a parent frame's; `overrideParentFrame` on an item on one of the spread's pages SHALL add a copy text frame at the folio's spread-mm box and align, `caption` style, template `{page}`, `z` 0, which prints equal to the folio (≤0.1 mm, same glyphs) in the PDF. `resolveSpread` SHALL return the spread's `folios {id, text, rectMm, align}` (omitted when none) in spread mm. The painter SHALL draw each folio in the parent layer after the parent frames and under every spread frame (canvas, Preview, site; never in list thumbnails) at its rect, Inter 3.1 mm × px/mm, not hit-testable; the Masters canvas SHALL mark each item with a `#` chip; the master inspector SHALL offer Show and (when on) Outer / Centre / Inner, and Book settings SHALL offer Start at, format and Skip first page.

#### Scenario: Outer folios on an A5 master

- **WHEN** a parent on an A5 book with 15 mm margins and a 5 mm safe area gets `setParentPageNumbers` `outer`
- **THEN** the left item is at x 15, y 200.33 mm aligned left, and the right item ends 15 mm from the spread's right edge aligned right

#### Scenario: Moving a spread renumbers

- **WHEN** a spread is moved to another index
- **THEN** its resolved folios read the numbers of the pages it now sits on, and no stored item changes

#### Scenario: Show on paints every page

- **WHEN** Show is turned on for the master every spread uses
- **THEN** each existing page shows its number at the folio box, a full-bleed spread frame covers it, and the spread list thumbnails show none

#### Scenario: Hide a page number, then reset

- **WHEN** a spread hides its master's right page-number item, then resets it
- **THEN** `spreadFolios` and the PDF page have no folio there, then have it again

### Requirement: Frame copy, paste and duplicate ops

The core SHALL paste a version 1 frames payload with `pasteFrames` / `duplicateFrames`: copies go on top with new ids, unlocked, as own frames, the spread leaves its template, and the group keeps its relative layout, stepping +5/+5 mm (≤ 20, never in place) while taken and clamped into the target pages + bleed.

#### Scenario: Duplicate steps off its source

- **WHEN** a frame at (10, 10) is duplicated with offset (0, 0)
- **THEN** the copy lands at (15, 15) on top with a new id, and the source is unchanged

#### Scenario: Paste into another book

- **WHEN** a caption's anchor is not pasted and a photo's asset is not in the target book (by `contentHash`, else `sourceRootId` + `relativePath`)
- **THEN** the caption is static with its copied text and the photo frame pastes empty

### Requirement: Fill book op

The system SHALL provide `planFillBook(book, assetIds, maxPages)` and op `fillBook` (`assetIds`, `templates`, `maxPages`) as one book op. Ids are kept in caller order, limited to gallery photos placed nowhere (spreads, local copies, cover, endpapers). They go, in order, into the empty own photo frames (not locked, not text, no photo) of the spreads before the last one, in reading order (left page then right page, top rounded to 1 mm, then left); then onto new best-fit spreads of 2 photos each (the last may take 1) inserted before the last page while the page count stays within `maxPages`; then into the last page's empty frames. Photos that do not fit stay unplaced (the tail of the order). Filled frames, cover, endpapers and master items stay unchanged, and the plan's counts equal the result.

#### Scenario: New book and twelve photos

- **WHEN** a book with spreads `1`, `2–3`, `4` (1, 2 and 1 empty frames) is filled with 12 unplaced photos and a 120-page limit
- **THEN** 4 photos go into frames and 8 onto 4 new spreads, the book reads `1, 2–3, … 10–11, 12` (12 pages), and page 12 holds the 12th photo

### Requirement: Layout cycle pill and keys

The active Pages-mode spread SHALL show a camera-locked `layout-cycle` pill (centre x = paper centre, bottom = paper top − 8 screen px, height 28) naming the current layout and `i/n` of its set: the inspector picker's layouts with as many slots as the spread has non-text frames, in picker order (Custom when the current layout is not in it). ‹ / › and Shift+`[` / Shift+`]` SHALL apply the previous / next layout (wrapping; from Custom › gives the first, ‹ the last) with the picker's op, keeping frame ids, and a run of presses on one spread SHALL be one "Change layout" undo step. The pill SHALL be hidden in Masters, in Preview, during an asset drag, marquee, frame gesture, crop or text edit, when the set has fewer than 2 layouts, and when a stacked spread's gap above is under 63 px (the keys still act then); bare `[` / `]` SHALL keep toggling the panels, and a press on the pill SHALL not activate a spread or start a marquee.

#### Scenario: Three presses undo in one step

- **WHEN** Shift+`]` is pressed three times on the active spread 2–3 and then Ctrl+Z
- **THEN** the spread has its first layout again, the frames keep their photos, fit, adjust and caption, and `]` alone still toggles the inspector

### Requirement: A spread is its layout or custom

`isCustom(book, spreadId, saved?)` SHALL return true when the spread's own photo frames differ in count from its layout's slots, or when any photo frame's box (paired with the slot of the same index) is more than 0.5 mm from that slot on any side; a distance of exactly 0.5 mm MUST still read as the layout. Text frames MUST be ignored. The slots SHALL be the catalog geometry for a catalog template id and the saved slots scaled to the spread for a saved id found in `saved` with the spread's page count; a spread without a layout has zero slots, and a saved id not found MUST read as custom. An unknown spread MUST read as not custom.

#### Scenario: Half a millimetre is still the layout

- **WHEN** a photo frame of a laid-out spread is moved 0.5 mm, then 0.51 mm, to the right
- **THEN** the spread reads not custom, then custom

#### Scenario: Back on the layout

- **WHEN** a moved frame is moved back onto its slot
- **THEN** the spread reads not custom

### Requirement: Frame style name

A book frame style MAY hold a person's `name` (trimmed, non-empty, at most 60 letters); a book without it loads and resolves unchanged, and the name never changes how a frame paints. The `newFrameStyle` op SHALL take an optional name, trim it, cut it to 60 letters and store none when blank, never copying the source style's name. A style's display name SHALL be its `name`, else the preset name, else `Style <n>`.

#### Scenario: Named new style

- **WHEN** `newFrameStyle` runs with name `"  Warm  "`
- **THEN** the new style stores `name: "Warm"` and is shown as `Warm`; undo removes it and redo restores the name
