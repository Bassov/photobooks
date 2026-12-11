## Decisions

1. `sampleHero` (`shelf/demo/designed.ts`) builds the hero by hand: each of `BOOK`'s 55 spreads through
   `siteSpreadOf(paperOf(BOOK, i, SPREADS[i].master))`; cover design A, picture 91. Slug stays `salt-water` until B11;
   link `thailand-summer-2026`.
2. The paper flows to the engine: `siteSpreadOf` carries `ground` and the first printed frame's caption (left edge,
   3.6 mm under it); a Caption text frame keeps its style. `Spread.ground` sets `--page` and `paperTypeVars` on the
   spread root, read by `engine.css` with today's colours as fallbacks: no ground draws as before.
3. R2: `sets.designed()` (`MADE_SAMPLE` on 7–8) feeds RD16 and PV06 (`PreviewBook designed`); `sets.hero()` is at rest.
4. Zoom: the reader's `onStart` calls `zoomFiles`, `upgrade` from 1600 to 3840 where `knowFiles` has the file.

## Touch-set & Test Plan

| File                                                               | Why          |
| ------------------------------------------------------------------ | ------------ |
| `uikit/next/src/shelf/demo/designed.ts`                            | hero         |
| `uikit/next/src/shelf/demo/books.ts`                               | sets         |
| `uikit/next/src/shelf/site/engine.ts`                              | ground       |
| `uikit/next/src/shelf/site/engine.css`                             | type colours |
| `uikit/next/src/shelf/site/book3d.ts`                              | zoom files   |
| `uikit/next/src/shelf/site/reader.ts`                              | zoom start   |
| `uikit/next/src/shelf/Site/SiteMount.tsx`                          | set name     |
| `uikit/next/src/shelf/PreviewBook/PreviewBook.tsx`                 | prop         |
| `uikit/next/src/shelf/PreviewBook/PreviewMount.tsx`                | prop         |
| `uikit/next/src/shelf/demo/PreviewFrame.tsx`                       | title        |
| `uikit/next/src/shelf/scenarios/site-lightbox/16-designed.tsx`     | R2           |
| `uikit/next/src/shelf/scenarios/site-preview-mode/06-designed.tsx` | R2           |
| `e2e/kit-next-demo-book-site.spec.ts`                              | checks 6, 7  |
| `e2e/kit-next-shelf-preview.spec.ts`                               | values       |
| `e2e/kit-next-paper-site.spec.ts`                                  | values       |

- Tests: unit `designed.test.ts`, `engine.test.ts`, `book3d.test.ts`; e2e checks 6, 7 with a paint probe on 21–22.
