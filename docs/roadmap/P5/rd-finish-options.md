# rd-finish-options

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-options
Status: done

## Scope

Redesign program stage `rd-finish`, item N3 (Owner 2026-12-05): the PDF card's options in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-finish` 4.3 and the Designer spec `rd-finish` (§3 `PdfOptions`, §4.3, §5 pdf-export PE06–PE09, §6 N3, §7 N3). Owner decisions D8 (no interface size), D9 and D10 (no radio, no tick box in Options). The growth of the sheet (N4), the runs (N5), the uploads (N6) and the Finish button (N7) are later items.

- [ ] `uikit/next/src/finish/PdfOptions/`: `Disclosure` `Options` with its summary at the right (11.5 `--ink-2`), closed row 32 with a hairline above and under; open: body padding 4 0 12 19, rows 6 apart, label 12.5 `--ink-2` in 136; `Segmented` `None | 2 pages a side | 4 pages a side` named `Booklet`, 369 × 30 filling the row; `Switch` `Bleed and crop marks` 30 × 18, then 4 px, 11.5 `--ink-2` `3 mm, from Generic` / `Trim size, no marks`; the sentence 12.5 / 1.45 `--ink-2`, 2 above
- [ ] The four summaries and the three sentences of hand-off 4.3 in `finish/demo/`; the setting is kept for the scenario's life; with a booklet picked the cover's rows leave the check list at once
- [ ] Scenarios PE06 Options open, PE07 No bleed, PE08 Booklet 2 a side, PE09 Booklet 4 a side no bleed; `e2e/kit-next-finish-options.spec.ts`
- **Browser check:** `/uikit/next/#/full/pdf-export?scenario=Options open` at 1440 × 900: the Options body 106.13 tall, `None` picked, the switch on, `3 mm, from Generic`; picking `4 pages a side` and switching bleed off makes the body 124.25 with two lines of words; with a booklet picked in `May refuse` the cover's rows are gone
- **Done when:** `e2e/kit-next-finish-options.spec.ts` green: body 106.13 / 124.25, the four summaries, the three sentences, the cover's rows leave with a booklet (checked by paint once); no `input[type=radio]` and no checkbox in the card; numbers from `measure.json`, sizes ≤ 0.5 px, colours exact; `e2e/kit-next-finish-sheet.spec.ts`, `e2e/kit-next-finish-check.spec.ts` and the other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
