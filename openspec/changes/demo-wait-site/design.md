## Decisions

1. `shelf/site/arrive.ts` (plain DOM on `core/arrival.ts`): `arrive(img, { ground, colour, src, late, lost })` sets the ground's colour, `data-pic` `wait` / `there` / `failed`, `data-still`, and the under picture. `late` never sets `src`; `lost` runs only with no colour (rd-shelf 4.6). `askAgain(root)` replaces failed pictures.
2. `engine.css`: `.ps-pic` fades over the kit tokens `--t-move` / `--ease-out` (`docs/design.md`); `ui-review` on the three states.
3. `Photo` gains `tone?`, `late?`; `SiteMount` maps `late` / `lateAfter` (photos first shown after a view) to `late: true`.
4. Cover ground = the photograph's area: A front, B plate, D top, wrapped spine holder.
5. The reader calls `askAgain` on landing; `go` / `jump` timing unchanged; `upgrade` skips under pictures.

## Touch-set & Test Plan

| Path                                                                 | Why           |
| -------------------------------------------------------------------- | ------------- |
| `uikit/next/src/shelf/site/arrive.ts`                                | new           |
| `uikit/next/src/shelf/site/arrive.test.ts`                           | unit          |
| `uikit/next/src/shelf/site/engine.ts`                                | uses arrive   |
| `uikit/next/src/shelf/site/engine.css`                               | states        |
| `uikit/next/src/shelf/site/engine.test.ts`                           | unit          |
| `uikit/next/src/shelf/site/reader.ts`                                | ask again     |
| `uikit/next/src/shelf/site/book3d.ts`                                | upgrade       |
| `uikit/next/src/shelf/Site/SiteMount.tsx`                            | late          |
| `uikit/next/src/shelf/demo/books.ts`                                 | tone          |
| `uikit/next/src/shelf/scenarios/site-lightbox/15-photo-lost.tsx`     | comment       |
| `uikit/next/src/shelf/scenarios/site-lightbox/17-photo-arriving.tsx` | scenario      |
| `uikit/next/src/pages/rd-shelf.ts`                                   | scenario name |
| `e2e/kit-next-demo-wait-site.spec.ts`                                | check 9       |
| `e2e/kit-next-shelf-one-empty.spec.ts`                               | RD15          |
| `e2e/kit-next-demo-site.spec.ts`                                     | failed count  |
| `e2e/kit-next-paper-site.spec.ts`                                    | failed count  |

Tests: unit (states, under picture, ask again, no colour → `is-empty`); e2e waiting (tone paint), there (picture), failed (dominant), interact (turn timed held vs there), closed book (Preview, Gather).
