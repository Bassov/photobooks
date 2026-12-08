## Decisions

1. A tile's book is its series' book as the shelf plans it (`shelf/demo/books.ts` `sets.eight()`, matched by slug;
   a duplicate `slug~N` by its original; `my`, `my-N` the sample book): each engine slot becomes a layout frame and
   its photograph (the kit's 160 px file), the cover takes the series' design, colour and photograph. Series books
   carry no master (master A's head reads the Oahu title); the editor's cells are BookPart's lane.
2. `siteBookOf(open)` starts from the series' engine book (ids, labels, credits) and replaces title, format, colour,
   pages and every spread with `siteSpreadOf(paperOf(open, i, master))`. A spread whose paper has no master item
   drops `items`, so the engine keeps its folios there (as P4 does off pages 7–8). Spreads past the engine's book
   reuse its last spread's kind under a new id.
3. The site's books: the open book first (in the hand, index 0) when published, then the other tiles last edited
   first. `toSite` marks the open book published (`Open site` shows only once Publish is done).
4. `SiteProps.books` also takes `readonly Book[]` (a new array mounts the shelf again; `SitePart` memoises on the
   session's `books` and `open`, so a note does not); `onMake` takes the `.ps-make` click (default prevented) through
   a ref.
5. Shelf import cost: the demo already loads `shelf/demo/books` (X12 `Gather.tsx`); no new chunk.

## Touch-set & Test Plan

| File                                         | Why                                         |
| -------------------------------------------- | ------------------------------------------- |
| `uikit/next/src/demo/book.ts`                | `bookOfSeries`, `siteBookOf`, `siteBooksOf` |
| `uikit/next/src/demo/book.test.ts`           | all nine tiles; the site's book             |
| `uikit/next/src/demo/joins.ts`               | `openBook`, `toSite`, `toStartFromSite`     |
| `uikit/next/src/demo/joins.test.ts`          | the site's joins                            |
| `uikit/next/src/demo/parts/SitePart.tsx`     | the session's books, `onMake`               |
| `uikit/next/src/shelf/Site/SiteMount.tsx`    | `books` list, `onMake`                      |
| `uikit/next/src/finish/demo/FinishCards.tsx` | `Open site` → `walk.toSite`                 |
| `e2e/kit-next-demo-site.spec.ts`             | the walk (3 tests)                          |
| `docs/roadmap/P5/rd-demo-site.md`            | item scope                                  |

Reuse: `siteSpreadOf`, `paperOf`, `sets`, `photosById`, the X9/X10 e2e helpers. Unit: vitest; e2e: Playwright with
`page.clock` for Publish's run; a pixel probe of the Title on pages 7–8.
