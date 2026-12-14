## Decisions

1. `geom(book)` reads `book.page`; `planBook` makes `page` from `FORMATS[format]`. `format` keeps naming the class.
2. `FaceOf = (book, view, side, res) => Face | null`, `Face = HTMLElement & { dispose?() }`. Given, the renderers
   put the face inside its side's `.ps-pb-paper` and draw no slots, texts, caption, items or folio; `null` → the
   paper alone. `renderViewSide` asks it for title and end views too.
3. A registry in `engine.ts` (`dropFaces(root)`, `refaceAt(root, res)`) is called where `book3d.ts` and
   `reader.ts` drop pages and by `upgrade`, which swaps no picture under a face. `Book3DOptions` /
   `ReaderOptions` pass `face` through.
4. `viewsOf`: `spreads` empty and `views` given → `views − 2` spread views between title and end.
5. §12: `Book3D` (ajar pose, end card) reads only `viewsOf` and `pageCount`; `map.ts` reads no spreads; the reader
   reads `spreads` once a book is opened (proposal scope-out). The PR body says so.

## Touch-set & Test Plan

| File                                        | Why                             |
| ------------------------------------------- | ------------------------------- |
| `uikit/src/shelf/site/engine.ts`            | geom, face, registry            |
| `uikit/src/shelf/site/engine.test.ts`       | geom 200 × 250, face given/null |
| `uikit/src/shelf/site/book3d.ts`            | viewsOf, SideOptions, upgrade   |
| `uikit/src/shelf/site/book3d.faces.test.ts` | views, face re-asked, dispose   |
| `uikit/src/shelf/site/reader.ts`            | pass face, drop faces           |
| `docs/roadmap/P5/polka-kit-site-page.md`    | item                            |

- Callers `demo/Gather.tsx`, `demo/book.ts`, `kit/CreditsPage.tsx`: none expected (no signature they use changes).
- e2e: none new (no pixel change); the item's kit e2e list runs unedited.
