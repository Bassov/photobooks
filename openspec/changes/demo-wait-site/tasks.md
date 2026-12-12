## Implementation

- [x] 1. `shelf/site/arrive.ts` + `engine.css` states + `arrive.test.ts` (2fc838d0; `arrive.test.ts` 7 tests)
- [x] 2. `engine.ts`: `Photo.tone` / `late`, `slotEl` and cover `img` through `arrive`; `engine.test.ts` failed keeps colour, no colour → `is-empty` (2fc838d0)
- [x] 3. `reader.ts` asks failed pictures again on landing; `book3d.ts` `upgrade` skips under pictures (2fc838d0; `arrive.test.ts` askAgain)
- [x] 4. `books.ts` `tone`; `SiteMount` `late` / `lateAfter`; scenario `site-lightbox / A photo arriving` (+ its name in `pages/rd-shelf.ts`); RD15 comment (2fc838d0)
- [x] 5. `e2e/kit-next-demo-wait-site.spec.ts` (check 9, 5 tests green); RD15 + `.is-empty` counts in the three site specs (green)

## Manual test scenarios

1. `#/full/site-lightbox?scenario=A photo arriving`: 06's frame in its tone; turn back and forth at once.
2. `#/full/site-lightbox?scenario=A photo that did not load`: the lost frame in its `dominant`, no line, nothing said.
3. `#/demo` Preview with 91 held: closed book's front in `rgb(30, 37, 38)` with the title.

Kit-only change: agent manual-qa drives the prod editor, not `/uikit/next/`; the three scenarios are walked by
`e2e/kit-next-demo-wait-site.spec.ts` with paint (1 OK, 2 OK, 3 OK in Preview and in Finish's gathering).
ui-review: no findings (kit tokens `--t-move` / `--ease-out`; no fade under reduced motion; wait / there / failed
covered; nothing said by colour alone).
