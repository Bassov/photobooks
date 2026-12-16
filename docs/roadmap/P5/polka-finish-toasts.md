# polka-finish-toasts

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-finish-toasts
Status: done

P42b of Spec rd-prod-w6 §8 (lane finish-ui, after P41 `polka-finish-site`): the Finish button's number and
triangle and the toasts of a run that ends with the sheet closed (kit `finish-sheet` FS06–FS10), over P42a's
`finishRuns` (`hiddenEnd`) and the editor's toast queue (`say`, `take`).

## Scope

- [x] `src/polka/finish/useFinishButton.ts` (+ test): the kit's `finishOf` over `finishRuns`, each run's step
      (§6, §7): ring and number with the sheet closed (two runs: the lower), the tooltip's sentences,
      `aria-label` `Finish. <tooltip>`, the triangle after a hidden failure until the sheet opens; a press opens
      the sheet. The return shape `Bar.tsx` consumes stays.
- [x] New `src/polka/finish/hiddenToasts.ts` (+ test): `hiddenEnd` → done: one tick toast with `Show`, gone after
      8 s or when the sheet opens; failed: the two-line triangle toast with the reason and `Show`, until `Show` or
      the sheet opens; keys `finish:pdf`, `finish:publish`, `finish:site`; an end with the sheet open brings none.
- [x] `src/polka/finish/FinishHost.tsx` (+ test): opening with a result puts that card in view with focus; a
      result seen in the open sheet is gone at the next opening.
- [x] e2e `e2e/polka-finish-toasts.spec.ts`: Musts R1–R8. "Leaving the book" is not built in this wave (§10).
- **Browser check:** `?ui=polka&testLibrary`, a PDF run held at 46 % with the sheet closed: the button reads
  `46 %` with its tooltip; the run done: the tick toast, `Show` opens the sheet on the PDF card.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; R1–R8 pass in
`e2e/polka-finish-toasts.spec.ts`; unit tests for `useFinishButton.ts`, `hiddenToasts.ts`, `FinishHost.tsx`.

## Done

The button and the toasts come from the kit's `finishOf` and the toast queue. `FinishHost` starts the toasts, so
no `src/polka/editor/**` edit was needed. R1–R8 pass in `e2e/polka-finish-toasts.spec.ts`. The toasts match the
kit's own FS09 and FS10 in place and size (210 × 36 and 380 wide at 1440 × 900), not the Spec's Studio figures
(221, 286).
