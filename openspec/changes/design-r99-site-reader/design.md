## Decisions

1. M296: a page card's slot (`openedSpreads`) is the union of the page's frames (`resolveParentFrames`, as `siteSlides`) clipped to the page, frames off the page vertically skipped; `both` keeps the whole spread. One slot per card stays, so the kit's sequence is unchanged and its `zoomsFor` brings a page with margins closer.
2. M295: `src/shelf/site.css` declares the kit's four Newsreader faces verbatim (via `../../uikit/public/fonts/`, like Schibsted); `CHROME_FACES` adds the four woff2 files and `OFL-Newsreader.txt` for `viewer/fonts/`. No Cyrillic face (D9).

## Touch-set & Test Plan

| Path                                         |
| -------------------------------------------- |
| `src/shelf/reader/bookData.ts`               |
| `src/shelf/reader/bookData.test.ts`          |
| `src/shelf/site.css`                         |
| `scripts/vite-site-viewer-manifest.mjs`      |
| `scripts/vite-site-viewer-manifest.test.mjs` |
| `e2e/polka-site-reader-phone.spec.ts`        |
| `e2e/polka-site-reader.spec.ts`              |
| `docs/roadmap/P5/design-r99-site-reader.md`  |

- Reuse: kit geometry; `resolveParentFrames`, `getSpreadSizeMm`, `sampleSiteInput`. `check-polka-tree` T5 skips `src/shelf/`.
- Unit: card slots per page, bleed clipped, off-page frames skipped; Newsreader set declared by kit and site CSS.
- e2e: kit vs product, one measure: phone geometry and scale, 1440 title ink width and Newsreader loaded. R8 F2 compares the on-screen columns of a page brought closer.
