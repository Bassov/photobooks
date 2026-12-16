## Decisions

1. **Open state.** `useSheet.ts` keeps a small external store (open, tab, chip, contact grid) that outlives the
   pager's turn. `SpreadHost.tsx` is off limits and passes no `onAllLayouts`, so `SheetHost` binds the kit bar's
   `All layouts` button with a delegated listener (as the kit's `SheetDemo`) and marks its `aria-pressed`;
   `toggleSheet` is exported for the later one-line wire (PR body gap).
2. **Turn rule (w2-2 §5).** The kit sheet is keyed by `spreadId`: a turn draws a fresh aside in the same commit
   (list at its top, menu closed); tab and chip come from the store.
3. **Tiles.** The engine's picker list (`pickerBuiltins`, merged, sorted by photo count) drawn by `thumbs.ts`
   (gains the kit's `Landscape + two portraits`); `My templates` of the spread's page count.
4. **Acts.** A tile and the contact sheet go through P15b's `takeLayout` (one `Change the layout` step, the tray
   toast; contact = the engine's `contact-CxR` grid); Spacing / Background are `setSpreadGrid` /
   `setSpreadBackground`. `save` and `hover` do nothing yet (P16b).
5. **UI.** The kit's `LayoutsSheet` brings every token; no new token; skill `ui-review` before push.

## Touch-set & Test Plan

| File                                                 | Why                                       |
| ---------------------------------------------------- | ----------------------------------------- |
| `src/polka/editor/slots/Sheet.tsx`                   | the slot                                  |
| `src/polka/editor/layouts/SheetHost.tsx`             | the kit sheet, the bar's button, the turn |
| `src/polka/editor/layouts/useSheet.ts`               | the `Sheet` from the book and the store   |
| `src/polka/editor/layouts/thumbs.ts`                 | the kit's tenth name                      |
| `src/polka/editor/layouts/testing/layoutsTestApi.ts` | e2e seam `addTemplate` (Save is P16b's)   |
| `e2e/polka-layouts-sheet.spec.ts`                    | Y3, Y4, Y7–Y11                            |

- Reuse: `takeLayout`, `pickerBuiltins`, `sortByPhotoCount`, `thumbOf`, saved-template ops, `effectiveGrid`.
- Unit: `useSheet.test.tsx`, `SheetHost.test.tsx`, `thumbs.test.ts`. e2e at 1440 × 900 and 1024 × 768.
