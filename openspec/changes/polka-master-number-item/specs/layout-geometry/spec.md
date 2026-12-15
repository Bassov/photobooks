## MODIFIED Requirements

### Requirement: Live captions

A text frame SHALL be live when its content is a template anchored (`anchorFrameId`) to an image frame of the same book spread. With a photo in the anchor, `{date}` (`capturedAt` as `D Mon YYYY`, English month table; `Z` / offset → local date; else the first `YYYY[-:]MM[-:]DD`; unparseable → empty), `{title}`, `{caption}` (no fallback to title) and `{camera}` SHALL read the photo's asset, and parts left empty after a `·` split SHALL be dropped; an anchor without a photo SHALL print `—` per photo token. In any template `{spread}` SHALL print the pages of the spread it is drawn on in the pager's words without `Pages` (`1`, `2–3`, a single last page `8`; empty for a spread not in the book), the same on screen, in the PDF and on the site. In any template `{page}` SHALL print the number of the page the frame's middle stands on (`start + p − 1` in the book's format, roman zero and a spread not in the book → empty; `skipFirst` does not apply). `editText` SHALL keep the content type. `setTextLive` on SHALL turn the text into the template and anchor the nearest image frame (rect-to-rect mm gap, frames with a photo first, ties → lower index; no image frame → no-op); off SHALL store the resolved text and drop the anchor. `setTextAnchor` SHALL re-anchor to an image frame of the spread. After every op, an anchor that is not an image frame of its spread SHALL make the caption static with the text resolved before the op, in the same step, so `bad-text-anchor` never fires.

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

- **WHEN** a `{page}` text stands on page 7 and a spread is inserted before its spread
- **THEN** it resolves to `7`, then `8`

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
