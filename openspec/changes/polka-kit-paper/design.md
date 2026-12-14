## Decisions

1. `Slot.tsx` takes its photo as `SlotPhoto { src, alt, focus, missing?, tone?, ratio? }` and the picture's address
   by `srcAt` (source as given by default); the mat colour is its own `SLOT_MAT_COLOR` (equal to the demo's
   `MAT_COLOR`, pinned by a test). No `demo/`, `sample/` or `frame/demo` import, so a later door line holds.
2. `SpreadPaper.tsx` keeps the name `Slot` as the sample's wrapper (tone, ratio, `atWidth`/`paperSrc`), so
   `DesignSurface`, `CarriedCopy`, `PhotoSection` are untouched; it re-exports `Crop`, `NO_CROP`,
   `straightenScale`, `SPREAD_ASPECT`.
3. `PaperBox` takes `style` (width and the paper's colour vars) rather than computing `paperTone` (which reads
   `cover/demo`); drop places go in `over`, after the fold, as today's DOM order.
4. `OnTable.frames` are the text frames whose text is left out (the quiet `+`); `label` is the table's
   `aria-label`, absent from the wrapper so the DOM is unchanged. The `onOver` bookkeeping stays in the wrapper.

## Touch-set & Test Plan

| Path                                                 |
| ---------------------------------------------------- |
| `uikit/src/book/SpreadPaper/Slot.tsx`                |
| `uikit/src/book/SpreadPaper/PaperBox.tsx`            |
| `uikit/src/book/SpreadPaper/SpreadPaper.tsx`         |
| `uikit/src/book/SpreadOnTable/OnTable.tsx`           |
| `uikit/src/book/SpreadOnTable/SpreadOnTable.tsx`     |
| `uikit/src/book/CarriedSpread/CarriedSpread.tsx`     |
| `uikit/src/book/demo/BookDemo.tsx`                   |
| `uikit/src/book/place.ts`                            |
| `uikit/src/design/demo/place.ts`                     |
| `uikit/src/book/SpreadOnTable/QuietOver.tsx`         |
| `uikit/src/book/SpreadPaper/PaperText.tsx`           |
| `uikit/src/book/SpreadPaper/Slot.test.ts`            |
| `uikit/src/book/SpreadPaper/PaperBox.test.ts`        |
| `uikit/src/book/SpreadOnTable/OnTable.test.ts`       |
| `uikit/src/book/CarriedSpread/CarriedSpread.test.ts` |

- Unit: slots drawn and props passed through for `Slot`, `PaperBox`, `OnTable`, `CarriedSpread`; moved helpers.
- e2e: the kit's spread specs unedited (`pnpm test:e2e:changed:quiet` plus the `pk-spread` specs).
