## Decisions

1. React Aria's `Virtualizer` with our `StripLayout`, not a window of our own: RAC keeps the whole collection without DOM, so Shift runs, Home/End, type-ahead, the focused key and `aria-rowcount` cover all 1000; our own window would cut the collection to the drawn tiles.
2. `StripLayout` lays out the whole strip (tiles at their ratio, 8 apart, 17 px divider) and draws the view plus one view each side, so `302fb621`'s observer still sees the tiles beside the view.
3. Rows are found by `data-key`, never by DOM index. A reused row: `watchStripView` follows `data-photo`; the picture is keyed by photo.
4. A leaving tile has no room in the layout; the tiles after slide in (`left` transition).
5. RAC's `pointer-events: none` while scrolling is undone (`!important`, a deliberate exception) so a tile is hovered right after a scroll.

## Touch-set & Test Plan

- `uikit/src/frame/Tray/`: `stripLayout.ts` (+test), `TrayTiles.tsx`, `Tray.tsx`, `Tray.css`; `uikit/src/ui/PhotoTile/PhotoTile.tsx` (ref, keyed picture).
- `src/polka/editor/tray/stripScroll.ts` (+test): reused rows.
- `EditorScreen`, `EditorScreenDesign`, `MasterEditHost` tests: their `ResizeObserver` stub gets `unobserve` (RAC's virtualizer calls it).
- e2e: `kit-next-frame-tray`, `kit-next-frame-tray-reading`, `kit-next-cover-r74-missing-file`, `kit-next-rd-frame-tray-demo`, `polka-saving-reopen`, `polka-reload-read` (counts by `aria-rowcount`); `kit-next-design-photos`, `kit-next-book-carry`, `kit-next-book-replace-caption`, `kit-next-book-drop-places`, `kit-next-r89-book-counts`, `kit-next-demo-book-demo`, `polka-thumbs` (a far tile scrolled to); `fixtures/trayStrip.ts` (both helpers).
- Reuse: RAC `Virtualizer`, `Layout`; existing tokens, no new ones.
- Tests: unit (layout, reused rows); e2e kit tray (scroll, keys, paint at the end, no page scroll); perf: the existing `thumb-warm-slice` gate.
