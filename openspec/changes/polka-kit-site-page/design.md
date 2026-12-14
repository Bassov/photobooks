## Decisions

1. `geom(book: Pick<Book, "page">)`; `Plan` carries `page`; `planBook` makes `page` from `FORMATS[format]` and hands
   it to `geom`. `format` keeps naming the class.
2. `type Face = HTMLElement & { dispose?(): void }`, `type FaceOf = (book, view, side, res) => Face | null`.
   Given `face`, `renderSpread` draws the papers, asks `face(book, spreadIndex + 1, side, res)` for each side and
   puts the element inside that side's `.ps-pb-paper` (already the page's box), marked `data-face`; no slots,
   texts, caption, items or folios. `renderPage` asks only its own side. `renderViewSide` asks the face for every
   view kind (title and end too: P46b's `faceOf` returns the kit's own there). A missing spread with no face →
   the paper alone.
3. A registry (`WeakMap` paper → asker, face, res) in `engine.ts`: `dropFaces(root)` disposes every face under
   `root`; `refaceAt(root, res)` asks each again at a larger `res`, disposing the old one.
4. `book3d.ts` `upgrade` calls `refaceAt` first and swaps no `<img>` under `[data-face]`. Drops: `Book3D` leaves
   re-render, `unmountLeaves`, `destroy`; `reader.ts` page cache trim/clear, strip/grid rebuild, `destroy`.
   `Book3DOptions.face` / `ReaderOptions.face` pass it through.
5. `viewsOf`: `spreads` empty and `views` given → `views − 2` spread views between title and end.

## Touch-set & Test Plan

| File                                     | Why                             |
| ---------------------------------------- | ------------------------------- |
| `uikit/src/shelf/site/engine.ts`         | geom, face, registry            |
| `uikit/src/shelf/site/engine.test.ts`    | geom 200 × 250, face given/null |
| `uikit/src/shelf/site/book3d.ts`         | viewsOf, SideOptions, upgrade   |
| `uikit/src/shelf/site/book3d.test.ts`    | views, face re-asked, dispose   |
| `uikit/src/shelf/site/reader.ts`         | pass face, drop faces           |
| `docs/roadmap/P5/polka-kit-site-page.md` | item                            |

- e2e: none new (no pixel change); kit e2e list from the item run unedited.
