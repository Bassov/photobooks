## Implementation

- [ ] 1. `shelf/site/arrive.ts` + `engine.css` states + `arrive.test.ts`
- [ ] 2. `engine.ts`: `Photo.tone` / `late`, `slotEl` and cover `img` through `arrive`; `engine.test.ts` failed keeps colour, no colour → `is-empty`
- [ ] 3. `reader.ts` asks failed pictures again on landing; `book3d.ts` `upgrade` skips under pictures
- [ ] 4. `books.ts` `tone`; `SiteMount` `late` / `lateAfter`; scenario `site-lightbox / A photo arriving`; RD15 comment
- [ ] 5. `e2e/kit-next-demo-wait-site.spec.ts` (check 9); RD15 + `.is-empty` counts in the three site specs

## Manual test scenarios

1. `#/full/site-lightbox?scenario=A photo arriving`: 06's frame in its tone; turn back and forth at once.
2. `#/full/site-lightbox?scenario=A photo that did not load`: the lost frame in its `dominant`, no line, nothing said.
3. `#/demo` Preview with 91 held: closed book's front in `rgb(30, 37, 38)` with the title.
