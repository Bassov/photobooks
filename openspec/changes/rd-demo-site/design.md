## Decisions

1. A tile's book is its series' book as the shelf plans it (`sets.eight()` by slug; `slug~N` its original's;
   `my`, `my-N` the sample book): engine slots → layout frames and photographs, the series' cover. No master
   (master A's head reads the Oahu title).
2. `siteBookOf(open)`: the series' engine book with the session's title, format, colour, pages and every spread
   `siteSpreadOf(paperOf(open, i, master))`; a paper with no master item drops `items`, so the engine keeps its
   folios; spreads past the engine's book reuse its last spread's kind.
3. The site's books: the open book first (in the hand) when published, then the tiles last edited first; `toSite`
   marks it published. `SiteProps.books` also takes `readonly Book[]` (`SitePart` memoises on `books`/`open`);
   `onMake` takes the `.ps-make` click through a ref.
4. No new tokens or primitives: the shelf engine and the kit's `Button` as they are.

## Touch-set & Test Plan

| File                                         | Why            |
| -------------------------------------------- | -------------- |
| `uikit/next/src/demo/book.ts`                | the books      |
| `uikit/next/src/demo/book.test.ts`           | unit           |
| `uikit/next/src/demo/joins.ts`               | the joins      |
| `uikit/next/src/demo/joins.test.ts`          | unit           |
| `uikit/next/src/demo/parts/SitePart.tsx`     | session's site |
| `uikit/next/src/shelf/Site/SiteMount.tsx`    | list, `onMake` |
| `uikit/next/src/finish/demo/FinishCards.tsx` | `Open site`    |
| `e2e/kit-next-demo-site.spec.ts`             | the walk       |
| `docs/roadmap/P5/rd-demo-site.md`            | scope          |

Reuse: `siteSpreadOf`, `paperOf`, `sets`, `photosById`. e2e: happy (Open site, the book in the hand), interact
(Back to Polka, Make your own, two tiles), paint (the Title on 7–8); `page.clock` for Publish. Skill `ui-review`.
