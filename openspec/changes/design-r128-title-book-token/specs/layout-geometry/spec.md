## MODIFIED Requirements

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
