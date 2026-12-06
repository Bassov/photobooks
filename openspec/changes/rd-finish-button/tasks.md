## Implementation

- [x] 1. `frame/FinishButton/` (button, CSS, `FinishToasts`) — 1c4bfc0d
- [x] 2. `TopBar` `finish` prop; `FrameDemo` forwards `finish` and `toasts` — 1c4bfc0d
- [x] 3. `finish/demo/hidden.ts` and the Finish demo's wiring (press opens, hidden runs, toasts) — 1c4bfc0d
- [x] 4. Scenarios FS07–FS10 — 1c4bfc0d
- [x] 5. `e2e/kit-next-finish-button.spec.ts` — 6 passed; `e2e/kit-next-*` 458 passed

## Manual test scenarios

1. `#/full/finish-sheet?scenario=Hidden`: hover the Finish button, read the tooltip, click: the sheet opens with the PDF running.
2. `Failed while hidden`: the triangle and the two-line toast; `Show` opens the sheet; close: `Finish`.

- OK (e2e walk, kit-only: `pnpm agent manual-qa` drives the product editor, not the kit): both scenarios are the steps of `e2e/kit-next-finish-button.spec.ts` FS07 and FS10, green at 1440 × 900; `pnpm uikit:qa:quick` 63 passed, 0 console errors.
