## Implementation

- [ ] 1. The fold in `FlatplanCell` (CSS of Spec 4.3; the words' box as the warning's span; `.pk-fp-warn` 11 tall)
- [ ] 2. The folded triangle's tooltip (`useNoteTip` `folded`, `WarnTipContext`, provided by `TagDemo`)
- [ ] 3. `masters/demo/longBook.ts` and `TagDemo` `of` / `reveal`
- [ ] 4. Scenarios MF09, MF10 (`masters/scenarios/missing-files/`), TG07; `pages/rd-book.ts` lists them
- [ ] 5. `e2e/kit-next-masters-label-fold.spec.ts`

## Manual test scenarios

1. `#/full/missing-files` `Three digits, narrow cell`: pointer on pages 109–110 → ▲ alone; rest on ▲ → `2 photos are not in 2026-02 Oahu` under it; off the cell → all in full.
2. `Label in Design`: pages 7–8 under the pointer → `1 empty` gone, ▲ `1 missing` whole; rest on ▲ → no tooltip.
