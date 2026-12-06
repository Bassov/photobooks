# rd-finish-check

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-check
Status: done

## Scope

Redesign program stage `rd-finish`, item N2 (Owner 2026-12-05): the PDF card's check list in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-finish` 4.2 and the Designer spec `rd-finish` (§3 `CheckList`, §4.2, §5 pdf-export, §6 N2, §7 N2). Owner decisions D8 (no interface size), D9 and D10. Options (N3), the growth and the scrolling right side (N4), the runs (N5), the uploads (N6) and the Finish button (N7) are later items.

- [ ] `uikit/next/src/finish/CheckList/`: the five kinds (fine: tick; to look at: triangle; may refuse: triangle, the sentence in 600; only told: the 4 px `--ink-3` dot, the sentence `--ink-2`; checking: the 12 px ring, `--ink-2`, `role="status"`), the pages at the right (at most five, then `+N`), `Show` named `Show: <the sentence>`, the hidden word before each sentence, the line under the list when a row may refuse
- [ ] `finish/demo/check.ts`: the rows, their order (may refuse, to look at, only told; the pages' rows before the cover's), the pages' words, where `Show` goes
- [ ] `Show` closes the sheet, sets the frame's view (`spread` for one place, `book` for several) and writes `data-shown` on the frame's root (`spread:8`, `book:2`, `cover`, `missing`, `settings`, `font`)
- [ ] Scenarios PE01 Checking, PE02 No problems, PE04 May refuse, PE05 Long list; `e2e/kit-next-finish-check.spec.ts`
- **Browser check:** `/uikit/next/#/full/pdf-export?scenario=May refuse` at 1440 × 900: nine rows, three in 600, two grey with a dot, the line under the list; `Show` on `1 photo under 100 ppi` closes the sheet and the frame shows a spread with `data-shown="spread:9"`
- **Done when:** `e2e/kit-next-finish-check.spec.ts` green: kinds (weight 600, the dot 4 px `--ink-3`, `--ink-2`), order, the line under the list, rows 30 and 38.8, `+N`, `data-shown` per row kind, the hidden words; numbers from `measure.json`, sizes ≤ 0.5 px, colours exact; the rows checked by paint once; `e2e/kit-next-finish-sheet.spec.ts` and the other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `frame/**` untouched
