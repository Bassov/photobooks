## Implementation

- [x] 1. `StripLayout`: one row of parts and tiles for RAC's `Virtualizer`, the view and one view each side drawn (`stripLayout.test.ts`).
- [x] 2. `TrayTiles` virtualized: tile height measured, ratios and leaving tiles as layout options; CSS for the block strip, parts, divider, close-up, pointer (`8e1b6404`; `e2e/kit-next-frame-tray.spec.ts`).
- [x] 3. `Tray` finds rows by key (Del, carry, go, tooltip, cross) (`8e1b6404`; `e2e/kit-next-book-tray-remove.spec.ts`).
- [x] 4. `watchStripView` follows a reused row; the tile's picture keyed by its photo (`stripScroll.test.ts`).
- [x] 5. Specs that counted every tile count `aria-rowcount`; e2e for the drawn window, focus, paint and keys (`kit-next-frame-tray.spec.ts`).

## Manual test scenarios

1. Kit `#/demo` tray with 91 photos: scroll the strip end to end; every tile in view is painted; hover and press a tile right after the scroll.
2. Product (Polka) with a big folder: fling the tray; pick, Shift-pick across the view, Home/End, Del a tile (the next ones close up), carry a tile to a spread.

manual-qa: blocked at the welcome screen (header intercepts `start-session`); both scenarios OK by e2e: `kit-next-frame-tray` (end painted, hover after scroll, Shift run over undrawn tiles, keys), `polka-design-photos` M320, `polka-tray-remove`, `polka-arrange-carry`, `polka-thumbs`.
