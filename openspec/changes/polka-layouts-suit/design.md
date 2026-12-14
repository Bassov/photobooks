## Decisions

1. `best.ts` exports `rankLayouts` (the candidates `bestLayout` already scores, fitting ones only, stably sorted by mismatches then empty slots) and `layoutId`; `bestLayout` becomes "no photos → one-per-page, else `rankLayouts[0]`, else `contact-5x4`" — same picks, since a stable sort keeps the earlier candidate on a tie as the old strict-less loop did.
2. `layoutsThatSuit` = `rankLayouts` (catalog candidates, then `saved` layouts of the spread's page count, as in `bestLayout`), or `[bestLayout]` when empty (no photos, or too many), near-duplicates dropped: two layouts merge when their slot rects match one-to-one (any order) with every edge within 1 % of the spread width / height. The earlier (better) one stays, so `bestLayout` is always first.
3. `nextShuffle(current: string | null, suits)` returns the layout after the one whose `layoutId` is `current`, wrapping; an unknown or null `current` gives the first; an empty list gives `null`. No randomness: the walk is the list.

## Touch-set & Test Plan

- Files:

| Path                                    | Why                                      |
| --------------------------------------- | ---------------------------------------- |
| `src/core/templates/best.ts`            | share the ranking                        |
| `src/core/templates/suits.ts`           | new `layoutsThatSuit`                    |
| `src/core/templates/shuffle.ts`         | new `nextShuffle`                        |
| `src/core/index.ts`                     | export them (knip: no test-only modules) |
| `src/core/templates/suits.test.ts`      | unit + PBT                               |
| `src/core/templates/shuffle.test.ts`    | unit + PBT                               |
| `docs/roadmap/P5/polka-layouts-suit.md` | item scope                               |

- Reuse: `generateTemplateFrames`, `customLayoutRects`, `getSpreadSizeMm`, test fixtures `makeBook` / `makeSpread`.
- Tests: unit (suits order, best first, merge of a saved twin, no photos, too many photos; shuffle next / wrap / unknown / empty); PBT (from the first, n calls visit every layout once then return; on random books `layoutsThatSuit[0]` is `bestLayout` and ids are unique). `best.test.ts` / `best.pbt.test.ts` unedited. No e2e (no UI).
