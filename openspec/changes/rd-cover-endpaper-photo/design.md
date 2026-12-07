## Decisions

1. `CoverDemo` holds `{ front, back, same }`; the back shows `same ? front : back`; a drop or Remove while on
   writes both sides (spec 4.5). The toast's `Undo` restores them.
2. New `cover/EndpaperPhoto/`: the image in `EndpaperSheet`'s `photo` slot; ring (2 px `--ink`, never light:
   rd-cover-2 4.10.1) and `PhotoBar` (`caption={false}`, top 12) in a new `selection` slot outside the clipping
   paper. `useEndpaperPhoto` mirrors `useCoverPhoto`.
3. `useCarry` gains an optional `place` (selector, sentence, drop) for a tray photo; `CarryTarget` and book users
   stay as they are. The lit sheet: `outline: 3px solid var(--yellow)`, offset 3.
4. `EndpaperOpen` gains the cells' photos; `FlatplanCell` (kind `endpaper`) draws it under the fold. Its side is
   read from the DOM (the cell after `Cover` is the front) because `Flatplan.tsx` is outside this lane.
5. `ui-review` on `#/full/endpapers`.

## Touch-set & Test Plan

| File                                                            | Why                     |
| --------------------------------------------------------------- | ----------------------- |
| `uikit/next/src/cover/EndpaperPhoto/EndpaperPhoto.tsx`          | photo, ring, bar        |
| `uikit/next/src/cover/EndpaperPhoto/EndpaperPhoto.css`          | rules                   |
| `uikit/next/src/cover/EndpaperPhoto/useEndpaperPhoto.ts`        | selection, crop, Remove |
| `uikit/next/src/cover/EndpaperSheet/EndpaperSheet.tsx`          | `selection` slot        |
| `uikit/next/src/cover/EndpaperSheet/EndpaperSheet.css`          | outline                 |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                       | state, carry            |
| `uikit/next/src/cover/demo/endpaperOpen.ts`                     | cells' photos           |
| `uikit/next/src/book/demo/useCarry.ts`                          | `place`                 |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`             | cell photo              |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.css`             | cell photo              |
| `uikit/next/src/cover/scenarios/endpapers/02-endpaper-photo.ts` | EP02, 03, 05, 06, 08    |
| `uikit/next/src/pages/rd-cover.ts`                              | notes                   |
| `e2e/kit-next-cover-endpaper-photo.spec.ts`                     | C10 checks              |

- Tests: e2e only: sheet, image fit and focus, ring, bar (566, 144) also on a dark book, carry outline and status,
  drop, Remove and Undo, cells both and one, a paint check.
