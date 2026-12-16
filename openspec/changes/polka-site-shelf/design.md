## Decisions

1. Kit scenario and `shelf.html?books=<n>` run in the same viewport; rects are read relative to `.pk-site`, so a kit
   `Boxed` scenario is compared with the product at the box's size. 820 × 1180 is no kit box: the form is asserted by
   class (`decideMode`: pile for 8, `is-strip` + `is-mapped` for 100).
2. One table of rows (scenario, page, books, viewport) drives the comparisons through M1's `measure`, generalised.
3. SH20, real time: a Playwright route holds the JS response whose body carries the sample's owner (content match,
   not a hashed name), then the chrome face's woff2 by its file name; while held the paint probes read the paper.
4. S4: a `long-animation-frame` observer and rAF gaps over a wheel run after a warm-up wheel; made shelf books
   checked against the hits in sight.
5. S6 `localhost`: the same server at `http://localhost:<port>`; BK poses read the product's book in hand (facing),
   a shelf book (spine) and the pointer on the hand (ajar). No product tokens: the kit's forms; the ring is `--ink`.

## Touch-set & Test Plan

| Path                           | Why                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `e2e/polka-site-shelf.spec.ts` | §6 rows, S1–S6; M1–M4 kept                                                                  |
| `src/shelf/model/bookOf.ts`    | BK03: `Book.views` from the page count (P46a's table names it; the book ajar fanned 1 leaf) |
| `src/shelf/model/kitShape.ts`  | the `views` field of the kit's `Book`                                                       |
| `src/shelf/site.css`           | SH20: the root paints `--paper` before `.ps-app` is mounted (no open PR edits it)           |

Reuse `restingAll`, `pixelsAt`, kit selectors. A model fix adds its file + unit test beside.
