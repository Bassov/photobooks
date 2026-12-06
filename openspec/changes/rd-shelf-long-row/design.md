## Decisions

1. `site/row.ts` holds the pure sums (75 % rule, places, stops, shortest move, books in sight, wheel step); `shelf.ts` draws. No new React, no worker (no decode added).
2. `byH` reads the room without the map's slot (`measure().bare`); once long, `.is-long` shows the slot and the size comes from the slotted room (spec 4.2: 19.15). The test never reads the slotted room, so no oscillation.
3. `items` is sparse: `bookAt(i)` makes a book on demand; a long row makes `seenRange` of the move and drops the rest after `GONE_MS`. Fit, strip and pile make all.
4. Motion: one `pin` per layout (pick / arrows keep the left edge, wheel a start, Home / End a stop) through the books' `to()` springs; the wheel lays out `immediate`.
5. Label x follows the drawn book: 217.55 at 19.15 (measure.json's 218.09 is the Studio's 19.31 still).
6. No new tokens: the slot's gap 9 and height 22 are the spec's Designer values (Studio `.sk-top-r`), not tokens. UI review: e2e plus `ui-review`.

## Touch-set & Test Plan

| Path                                                          | Why                                      |
| ------------------------------------------------------------- | ---------------------------------------- |
| `uikit/next/src/shelf/site/row.ts`                            | new: the long row's sums                 |
| `uikit/next/src/shelf/site/shelf.ts`                          | long layout, lazy books, wheel, Home/End |
| `uikit/next/src/shelf/site/shelf.css`                         | `.ps-top-r`, `.ps-map-slot`              |
| `uikit/next/src/shelf/scenarios/personal-site/06-thirty.tsx`  | SH06                                     |
| `uikit/next/src/shelf/scenarios/personal-site/07-hundred.tsx` | SH07                                     |
| `e2e/kit-next-shelf-long-row.spec.ts`                         | new spec                                 |

- Reuse: `Book3D.to/setPose`, `spineWidthCm`, the row spec's settle pattern, `fixtures/paintProbe`.
- Tests: e2e only (no unit lane for the kit's next tree).
