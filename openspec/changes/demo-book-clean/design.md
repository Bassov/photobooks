## Decisions

1. The `salt-water` series leaves the shelf library. The hero's slug becomes `thailand-summer-2026`. A sample series stands in for the hundred's `s`. The sample's credit is `Photographs by the author` (hand-off 4.9 names).
2. In `BookDemo`, the Background swatch reads and writes the live spread's ground. `SheetDemo` keeps its own state.
3. The Shelf screen's own demo is the site with the sample in hand among the eight.
4. Check 8 is a node-only spec over tracked text files, using `salt-water|\boahu\b`. The word boundary skips base64 in the frozen archive css.
5. The shots come from `shots.mjs` with `SHOTS_KIT=next`: it loads `dist/next`, waits for the real host's pictures and writes the 300×188 WebP. The old-kit path and the strings `kit-tokens` pins stay.
6. UI: no token or primitive change. The swatch reuses `SpreadPaper`'s ground (`--page`, paper type). Skill `ui-review` runs before push.
7. Train joins: book's "no photo frame, no tile" stands while nothing with frames is taken there; once a layout with frames is taken on such a spread (demo's Three and one on 1–2), its row is that layout's family. Cells keep book's 640 (Spec rd-demo-book 2); earlier specs read the sample's numbers.

## Touch-set & Test Plan

| Path                                                            | Why                                          |
| --------------------------------------------------------------- | -------------------------------------------- |
| `uikit/next/src/demo/say.ts`                                    | train merge, hand-off 4.9                    |
| `uikit/next/src/demo/book.ts`                                   | talk's `OAHU` line                           |
| `uikit/next/src/shelf/demo/books.ts`                            | `CONFIG`, hundred, `creditOf`, `sets.sample` |
| `uikit/next/src/shelf/demo/designed.ts`                         | hero slug                                    |
| `uikit/next/src/shelf/demo/manifest.ts`                         | series gone                                  |
| `uikit/next/src/shelf/Site/SampleShelf.tsx`                     | screen demo                                  |
| `uikit/next/src/pages/rd-shelf.ts`                              | screen demo                                  |
| `uikit/next/src/pages/rd-start.ts`                              | prints credit                                |
| `uikit/next/src/kit/CreditsPage.tsx`                            | Thailand row                                 |
| `uikit/next/src/components-page/sections/110-type.tsx`          | words                                        |
| `uikit/next/src/components-page/sections/300-fields.tsx`        | words                                        |
| `uikit/next/src/components-page/sections/400-progress.tsx`      | words                                        |
| `uikit/next/src/components-page/sections/440-loading-empty.tsx` | sample photos                                |
| `uikit/next/src/components-page/sections/460-photo-tiles.tsx`   | sample photos                                |
| `uikit/next/src/book/demo/useSheet.ts`                          | swatch                                       |
| `uikit/next/src/book/demo/BookDemo.tsx`                         | swatch                                       |
| `uikit/next/src/book/demo/bookOps.ts`                           | swatch (`withGrounds`)                       |
| `uikit/next/src/book/demo/useLayouts.ts`                        | train join (`rowFor`)                        |
| `uikit/next/src/shelf/Site/SiteMount.tsx`                       | `sample` set                                 |
| `uikit/next/src/components-page/sample.ts`                      | sample tiles                                 |
| `uikit/next/src/book/SpreadPaper/paperSrc.ts`                   | tiles rule gone                              |
| `uikit/next/src/cover/CoverPhoto/fullSize.ts`                   | tiles rule gone                              |
| `uikit/next/src/settings/demo/hosting.ts`                       | bucket name                                  |
| `uikit/next/src/finish/demo/words.ts`                           | bucket name                                  |
| `uikit/next/src/start/demo/library.ts`                          | comment                                      |
| `uikit/next/src/book/FlatplanCell/warnTip.ts`                   | comment                                      |
| `uikit/scripts/shots.mjs`                                       | shots                                        |
| `e2e/kit-next-demo-book-clean.spec.ts`                          | checks                                       |

Also changed: unit tests beside the files above, `uikit/next/public/**` removals, shots and `CREDITS.md`, and the `e2e/kit-next-*` specs that name a removed value.

Tests: unit for `creditOf`, `sets.sample`, the hundred and the hero slug. e2e: check 8, swatch pixels on 107–108, Preview cover 91 and line, screen shelf, credits row.
