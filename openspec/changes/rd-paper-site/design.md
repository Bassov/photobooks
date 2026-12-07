## Decisions

1. Without `texts` / `items` / `look` / `angle`, `renderSpread` draws today's DOM; a `photoId: null` slot is no longer drawn (the planner never makes one).
2. Texts are drawn before the slot whose index equals their `under` (the rest after the last slot); folios only when `items` is undefined. A failed image marks the inner `.ps-pb-slot-in` `is-empty` on a styled slot.
3. CSS: `SpreadPaper.css`'s Paper, text and item rules copied with `ps-` names under `.pk-site`, floor `1px`; existing kit tokens only (`--font-book`, `--font-ui`, `--font-mono`), none added. `ui-review` applies.
4. `siteSpreadOf(paper, base, frames)`: a deliberate third argument, because `Paper` carries no layout frames (a layer's `box` wins). Photo ids pass as they are: the sample's `salt-water/NN` is the engine's scheme.
5. `designedHero(book)` (in `designed.ts`) puts `MADE_SAMPLE`'s pages 7–8 at spread 3 (view 4).

## Touch-set & Test Plan

| Path                                                               | Why                                |
| ------------------------------------------------------------------ | ---------------------------------- |
| `uikit/next/src/shelf/site/engine.ts`                              | types, render                      |
| `uikit/next/src/shelf/site/engine.css`                             | rules                              |
| `uikit/next/src/shelf/site/engine.test.ts`                         | unit                               |
| `uikit/next/src/shelf/demo/designed.ts`                            | new                                |
| `uikit/next/src/shelf/demo/designed.test.ts`                       | unit                               |
| `uikit/next/src/shelf/demo/books.ts`                               | `sets.hero()` calls `designedHero` |
| `uikit/next/src/shelf/scenarios/site-preview-mode/06-designed.tsx` | PV06                               |
| `uikit/next/src/shelf/scenarios/site-lightbox/16-designed.tsx`     | RD16                               |
| `uikit/next/src/pages/rd-shelf.ts`                                 | rows                               |
| `e2e/kit-next-paper-site.spec.ts`                                  | PV06, RD16                         |
| `docs/roadmap/P5/rd-paper-site.md`                                 | item                               |

Tests: units for DOM order, null slot, folios, look/angle and `siteSpreadOf`; e2e happy PV06 / RD16, `All pages` pressed live with an `elementsFromPoint` paint check, other pages' folio.
