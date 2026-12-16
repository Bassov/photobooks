## Decisions

1. `readerSlot` gives `mountReading` one `face` (by `book.slug`, P46b's `faceOf` of the opened book) and the shelf's
   `onOpen` from `openBook`; the kit's `reading.open` is the opening. The kit's `mountReading` passes no face to its
   reader: one optional `ReadingOptions.face` (no kit pixel moves; the kit passes none). Only kit styles are used.
2. `openBook`: one opening at a time; reads the data (cached per slug), fills the kit `Book`'s `spreads` in place
   (the kit finds next books by identity), awaits `img.decode()` (the browser decodes off the main thread; cap
   1500 ms, the kit's `ready`) of the view's pictures, then `reading.open`. A failed read: `say('This book did not
open')` (today's `SiteApp` navigates, no sentence).
3. `bookData`: `fetchBook`'s address (`pageHref(href) + 'book.json'`). The sample pages the e2e drives have no
   `book.json`: `site.html?book=<id>` reads `sampleSiteInput`, `#<slug>` (`?books=<n>`) builds the look's sample
   book at the entry's size and page count; both lazy (M2).
4. Phone cards (D40): one slot per `siteSlides` card, its photo a per-book placeholder (`late`, the paper's colour),
   so the shelf's face-less drawing stays the paper. Face sizes: 160 / 640 → 480 px (`site-thumb`), 3840 → 3200.
   The next book's data is asked when the end view's face is; a face of a book not in yet is a holder filled later.

## Touch-set & Test Plan

| Path                                   |
| -------------------------------------- |
| `src/shelf/slots/reader.ts`            |
| `src/shelf/slots/slots.test.ts`        |
| `src/shelf/reader/openBook.ts`         |
| `src/shelf/reader/openBook.test.ts`    |
| `src/shelf/reader/bookData.ts`         |
| `src/shelf/reader/bookData.test.ts`    |
| `uikit/src/shelf/site/reading.ts`      |
| `uikit/src/shelf/site/reading.test.ts` |
| `e2e/polka-site-reader.spec.ts`        |

- No gate config touched. Tests: unit per decision; e2e R1–R9, SH15 Enter, against the kit's `site-lightbox`; skill `ui-review`.
