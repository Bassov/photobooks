# rd-finish-r55-facts-button

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-r55-facts-button
Status: done

## Scope

- [ ] Round 55 of `rd-finish` (Designer parity p2 2026-12-07, NOT PASS), kit only, `uikit/next/` only. M186: the facts line under the book (`28 × 21 cm`, `26 pages`, `Generic print shop`) is 11.5 / 400 `--ink-2` (mock-ups 13, 13g, 25), not 500 (`.pk-finish-book-facts` in `finish/BookSide/BookSide.css`). M187: the top bar's Finish button behind an open sheet is the plain word `Finish`, 69 × 34, no ring, no `aria-label` (hand-off 4.5 "with the sheet closed"; `13c`); once the sheet closes with a run going, the ring and number come back (`finishOf` in `finish/demo/hidden.ts`).
- Lanes: `uikit/next/src/finish/**` and the finish e2e specs; `frame/**` is not edited.
- **Done when:** `e2e/kit-next-finish-r55.spec.ts` pins the facts line weight 400, size 11.5, colour = `--ink-2` computed; the Finish button in PE10, FS06, IP04, SE03 and after a live `Save PDF`: text `Finish`, 69 × 34 (≤ 0.5 px), no ring painted (`elementsFromPoint`), no `aria-label`; after Esc with a run going the ring and number are back. Every `kit-next-finish-*` spec and the finish rows of `kit-next-widths` stay green; `kit-next-finish-sheet` pins the facts weight 400.
- **Browser check:** `/uikit/next/#/full/pdf-export?scenario=Saving`: the top bar says `Finish` behind the sheet; Esc: the ring with `46 %`.
