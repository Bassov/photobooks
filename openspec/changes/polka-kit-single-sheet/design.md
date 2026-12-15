## Decisions

1. `useSheet(own, start, notify, held, side?)`: with a side, tiles `pageLayouts(side)` (page fractions), contact
   `pageContactSheet`, `page: true`, own arrangement via `onPage`; what goes to the table (`shown`, `held.keep`)
   via `onSpread`. No side: today's values.
2. Templates kept by shape (pair `TEMPLATES`, page `PAGE_TEMPLATES`); `start.templates` seeds the start's shape;
   `Template N` counts the shown shape's list.
3. `saveOff`: the layout kept has no frame and no contact sheet or own arrangement is on (pairs too, §5).
4. Scenarios 12–20 use BookDemo's own sheet (`start.sheet`); `start.contact` with `held` is kept once on open.
   `SheetDemo` passes `sideOf` too.
5. Turn: BookFrame remounts per cell, so the pager's `onOpen` carries the sheet's state (open, tab, chip, both
   lists, margin, gap) into the next start; the remount drops hover and menu and resets the body's scroll. A press
   on the pager blurs a name field first, which keeps the typed name.
6. UI: kit demo only; reuses `LayoutsSheet` / `pk-lsheet-*` (`docs/design.md` kit), no new tokens; `ui-review` applies.

## Touch-set & Test Plan

| Path                                                |
| --------------------------------------------------- |
| `uikit/src/book/demo/useSheet.ts`                   |
| `uikit/src/book/demo/useSheet.test.ts`              |
| `uikit/src/book/demo/SheetDemo.tsx`                 |
| `uikit/src/book/demo/BookDemo.tsx`                  |
| `uikit/src/book/scenarios/single-pages/12-sheet.ts` |
| `e2e/kit-single-pages.spec.ts`                      |

- Unit (`renderHook`): side → tiles, counts, page, saveOff, chips, contact, save `Template 3`, lists by shape,
  carry; no side → pair values.
- e2e: S14–S22 by rects and colours; S15 / S16 paint by pixels.
