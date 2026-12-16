## Decisions

1. `colours.ts`: `#3e3c3b` then the kit's five; a saved colour outside them stands first, the six after it.
2. `coverModel.ts`: `wordOf(letter)` inverts the design table, so a pick is saved as the book's word; faces still read
   the core's `designOf` (nothing written on open) and `stampOn`.
3. `CoverScreen.tsx`: no `off`; a design pick → `setCoverStyle { design }`, a colour pick →
   `setCoverStyle { backFill }`, one `Cover style` step each; a pick re-renders from the store, so a standing mark
   redraws at once.
4. The parity test compares the core with the door only (`setTitle`, `emWidth`, title size, title colour,
   `spineType`) on 4 designs × 6 swatches × 5 titles × 3 spine widths. No door line is needed.
5. No new tokens: the kit's `CoverBarView` draws the groups.

## Touch-set & Test Plan

| Path                                         |
| -------------------------------------------- |
| `src/polka/cover/colours.ts`                 |
| `src/polka/cover/colours.test.ts`            |
| `src/polka/cover/coverModel.ts`              |
| `src/polka/cover/coverModel.test.ts`         |
| `src/polka/cover/CoverScreen.tsx`            |
| `src/polka/cover/CoverScreen.test.tsx`       |
| `src/polka/cover/coverDesign.parity.test.ts` |
| `e2e/polka-cover-designs.spec.ts`            |
| `e2e/polka-cover.spec.ts`                    |
| `scripts/check-css-tokens.mjs`               |
| `scripts/check-css-tokens.test.mjs`          |

- Gate edit: `TS_COLOUR_EXEMPT` gets the one file `src/polka/cover/colours.ts` (the cloth swatches are book
  content, as `src/core/cover.ts`); the kit's five live only in kit `demo/`, which no door may reach.

- Unit: swatches; `wordOf`; picks set the style, one undo step each.
- e2e: G1 rects, G2 dark-colour tone and rings (paint), G3 undo steps, G4 old book's bytes unchanged; V4's bar back
  in full parity.
