## Decisions

1. `site/reader.ts` is `shelf/reader.js` line by line (spring, leaf, narrow pages, strip, grid, end card); the box rule: geometry reads the root's box (`siteRoot`), pointers are mapped into it as `shelf.ts` `local` does, keys are heard on the root in capture and stopped while a book is open, so the shelf under it hears none.
2. The reader's DOM (`.ps-reader`, `.ps-reader-front`) and the message (`.ps-toast`, `site/toast.ts`) are siblings of `.ps-app` in `.pk-site`, not children: `shelf.ts` is not edited (H3's lane); the shelf's state class `.ps-app.is-reading` is set from `reading.ts`.
3. `site/reading.ts` is `app.js` `openBook` / `closeBook` / `nextBook` without the 3D flight: the shelf's existing `onOpen` seam opens it; reveal waits for the pages' decode. Scenarios use `Site`'s `read` (`view`, `grid`, `message`), applied after the shelf is whole and the reader revealed.
4. The Studio's non-`is-` state classes `has-grid` / `has-toast` become `ps-has-grid` / `ps-has-toast` (prefix rule, spec rd-shelf 2).
5. Copy link copies `location.href` (spec 2: the kit writes no address).

## Touch-set & Test Plan

| Path                                                              | Why                                 |
| ----------------------------------------------------------------- | ----------------------------------- |
| `uikit/next/src/shelf/site/reader.ts`                             | the reader                          |
| `uikit/next/src/shelf/site/reader.css`                            | its styles                          |
| `uikit/next/src/shelf/site/toast.ts`                              | the message                         |
| `uikit/next/src/shelf/site/toast.css`                             | its styles                          |
| `uikit/next/src/shelf/site/reading.ts`                            | open / close / next, scenario start |
| `uikit/next/src/shelf/Site/SiteMount.tsx`                         | mount + `read` prop                 |
| `uikit/next/src/shelf/scenarios/site-lightbox/06-all-pages.tsx`   | RD06                                |
| `uikit/next/src/shelf/scenarios/site-lightbox/07-end-card.tsx`    | RD07                                |
| `uikit/next/src/shelf/scenarios/site-lightbox/09-link-copied.tsx` | RD09                                |
| `uikit/next/src/shelf/scenarios/site-lightbox/12-phone.tsx`       | RD12                                |
| `e2e/kit-next-shelf-reader.spec.ts`                               | checks                              |
| `docs/roadmap/P5/rd-shelf-reader.md`                              | item                                |

Reuse: `book3d.ts` `viewsOf` / `viewLabel` / `renderViewSide`, `engine.ts` `renderSpread` / `renderCover`, `root.ts` `siteRoot`, `shelf.ts` `linkOf`, `paintProbe` `pixelsAt`. Tests: e2e only (kit has no unit lane): RD06, RD07, RD09, RD12, Open → reader → Shelf / Esc; `pages/rd-shelf.ts` builds `site-lightbox` from the files (covered by `kit-next-pages`).
