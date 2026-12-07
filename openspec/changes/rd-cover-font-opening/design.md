## Decisions

1. `coverNote(cover)` reads the title font too: its lost added font gives ▲ `font missing` first; the photo's notes as C4 otherwise. The e2e spec checks its table directly (the kit has no unit runner).
2. `FlatplanCell` Cover cell: while the font's note stands, a visually hidden `fontLostLine` sentence describes it (`aria-describedby`). C4's label row and the kit's `Toast` are reused unchanged; no new tokens (`docs/design.md`).
3. The opening toast joins rd-book's queue: `CoverDemo` provides `OpeningToastContext` on the first whole book only; `BookDemo` adds it after its missing-photos toast (newest lowest). Leaving the whole book clears it.
4. `Show` opens the Cover with the Title font list open; `ListBox autoFocus` focuses the title's row, so `FontList` does not change.
5. Whole-book scenarios take `fonts`; the two-toast check gets a second CV34 entry (D10.11).

## Touch-set & Test Plan

| File                                                                   | Why                           |
| ---------------------------------------------------------------------- | ----------------------------- |
| `uikit/next/src/cover/demo/coverNote.ts`                               | the one note                  |
| `uikit/next/src/cover/demo/fontWords.ts`                               | toast words, sentence         |
| `uikit/next/src/cover/demo/coverContext.ts`                            | toast context                 |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`                    | description                   |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.css`                    | hidden line                   |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                              | minimal: fonts, toast, `Show` |
| `uikit/next/src/book/demo/BookDemo.tsx`                                | minimal: queue the toast      |
| `uikit/next/src/cover/scenarios/cover-editor/34-cover-font-opening.ts` | scenarios                     |
| `e2e/kit-next-cover-rd-cover-font-opening.spec.ts`                     | C20 check                     |

- e2e empty: CV33's book, no note, no toast. Happy: CV35/47/48 geometry ±0.5, names, description, triangle paint. Interact: click opens the Cover; mending / another font; CV34 `Show` focus, no second toast, two toasts' order; `coverNote` table. Skill `ui-review` before push.
