## Implementation

- [x] 1. The fold in `FlatplanCell` (CSS of Spec 4.3; the words' box as the warning's span; `.pk-fp-warn` 11 tall) — 62076600; `kit-next-masters-label-fold` "the fold by the run's own widths", MF10
- [x] 2. The folded triangle's tooltip (`useNoteTip` `folded`, `WarnTipContext`, provided by `TagDemo`) — 62076600; "MF10: the folded triangle's tooltip", MF09 (none while the words show)
- [x] 3. `masters/demo/longBook.ts` and `TagDemo` `of` / `reveal` — 62076600; MF10 tests
- [x] 4. Scenarios MF09, MF10 (`masters/scenarios/missing-files/`), TG07; `pages/rd-book.ts` lists them — 62076600; `kit-next-pages`, `kit-next-index` green
- [x] 5. `e2e/kit-next-masters-label-fold.spec.ts` — 62076600; 5 passed

## Manual test scenarios

1. `#/full/missing-files` `Three digits, narrow cell`: pointer on pages 109–110 → ▲ alone; rest on ▲ → `2 photos are not in 2026-02 Oahu` under it; off the cell → all in full.
2. `Label in Design`: pages 7–8 under the pointer → `1 empty` gone, ▲ `1 missing` whole; rest on ▲ → no tooltip.

Manual QA: `pnpm agent manual-qa` cannot drive the kit (it waits for the product's editor shell); both scenarios are walked by `e2e/kit-next-masters-label-fold.spec.ts` (paint: ink and hit stack) — OK.
