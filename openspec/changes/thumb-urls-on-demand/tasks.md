## Implementation

- [x] 1. Hot cache makes a thumb's URL on first read and releases it by a deferred sweep (`src/editor/thumbCache.ts`, `src/lib/objectUrlRevoke.ts`; test `src/editor/thumbCache.test.ts`, commit ba22db84).
- [x] 2. Unit tests: 1,000 stored, none drawn, no URL; a scroll through them keeps live URLs bounded; same URL between reads (`src/editor/thumbCache.test.ts` "URLs on demand").
- [x] 3. Tray rows through React Aria `Collection` with dependencies; `readingStrip` keeps photo identity (`uikit/src/frame/Tray/Tray.test.ts` "the strip's rows", "readingStrip").
- [x] 4. e2e: scroll there and back through 1,000 photos, no tile that stays empty (`e2e/polka-thumb-urls.spec.ts`).

## Manual test scenarios

1. Open a book of 1,000 photos, scroll the tray to the end and back: every drawn tile gets its picture. Walked by `e2e/polka-thumb-urls.spec.ts` (stops at 25/50/75/100/60/30/0 %): every tile in view painted at each stop, the first tile shows its gradient (pixel probe), live URLs ≤ drawn tiles + 20 afterwards. No screenshot; DOM + pixel probe.
2. Tray keyboard (arrows, Home/End), click selection and Shift runs work as before: `e2e/polka-tray.spec.ts`, `e2e/kit-next-frame-tray.spec.ts`, `e2e/kit-next-frame-tray-reading.spec.ts` (47 passed with the drawn-tiles and thumbs specs).
