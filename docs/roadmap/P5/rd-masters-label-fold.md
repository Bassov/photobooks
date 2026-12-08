# rd-masters-label-fold

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-label-fold
Status: done

## Scope

Redesign program stage `rd-masters`, item M7 (Owner 2026-12-05; after M1, B21, B13, C22): a spread's label in Design, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.3 (`48`, `09d`) and the Designer spec `rd-masters` (§4.3 the warning's fold, §5 MF09, MF10, TG07, §6 M7, §7 M7, §8 the fold's CSS); rd-cover-3 Spec 3.3, 4.10.3, 4.10.4 (label row order, the quiet count stepping out, the note's tooltip). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). Arrange is unchanged (B21's pins).

- [x] Under the pointer in Design the right end is `Shuffle`, "…" and the tag, 2 px apart (120 with a letter, 138 with `None`); the quiet count steps out first, then the warning folds to its 11 × 11 triangle exactly when numbers + 12 + triangle + 4 + words + 12 + right end > the cell − 2, by the row's CSS alone; numbers never move, no transition; at rest nothing folds
- [x] The folded triangle keeps the words in the cell's name (the same at rest and under the pointer) and under the pointer, after 300 ms, says the first line of the toast the book opened with (`2 photos are not in 2026-02 Oahu`) in the plain tooltip 5.5 px under the label row, centred on the triangle; none while the words show, none by keyboard focus
- [x] The 120-page sample (`masters/demo/longBook.ts`): the sample's spreads repeated with their masters, pages 109–110 with two files gone
- [x] Scenarios MF09 `Label in Design`, MF10 `Three digits, narrow cell` (listed on rd-book's `missing-files` page), TG07 `Pages 7–8 under the pointer`
- [x] `e2e/kit-next-masters-label-fold.spec.ts`
- **Browser check:** `/uikit/next/#/full/missing-files?scenario=Three%20digits%2C%20narrow%20cell` at 1440 × 900: pages 109–110 under the pointer, `Shuffle`, "…" and the tag at the right end, the warning reduced to ▲; rest the pointer on ▲ → `2 photos are not in 2026-02 Oahu` under it; move off the cell → `109–110 ▲ 2 missing` in full. `Label in Design`: pages 7–8 under the pointer, `1 empty` gone, ▲ `1 missing` in full
- **Done when:** `e2e/kit-next-masters-label-fold.spec.ts` green at 1440 × 900 (±0.5 px): MF09 at rest the tag alone, warning and count in full; pointer: right end 120 at 145–265, the count out (hit stack), the warning in full (ink); MF10 at rest all in full; pointer: the triangle alone 11 × 11, numbers 0 px off, no transition; tooltip after 300 ms, 5.5 px under the row, centred on the triangle, painted, the opening line; none while the words show; the fold rule by the run's own widths at one whole-pixel cell either side with `None` 138; the cell's name unchanged. `kit-next-book-*` (B21 pins unchanged), `kit-next-cover-*`, `kit-next-masters-*`, `kit-next-pages`, `kit-next-index` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
