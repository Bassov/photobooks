## Implementation

- [x] 1. M238: one book state in `openFromSpread`; spread select, row, tags read it (`e2e/kit-next-masters-r75-master-return.spec.ts` M238)
- [x] 2. M239: whole-book scroll saved on open, restored with the tag's focus on `Done` / Esc / keyboard (spec M239)
- [x] 3. M240: the master's table named `Master X` (spec M240)

## Manual test scenarios

1. `master-items` / The list, a row under the pointer: Edit master → rename Base, numbers off → Done → select `A Base`; Whole book → row `A Base`, no chips.
2. `missing-files` / Three digits: tag 109–110 → Edit master A → Esc → same scroll, tag focused.

OK 1–2: walked by `e2e/kit-next-masters-r75-master-return.spec.ts` (21 passed) in a real kit page; `pnpm agent manual-qa` drives the product editor only, not kit pages. Kit `uikit:qa:quick` 63 passed.
