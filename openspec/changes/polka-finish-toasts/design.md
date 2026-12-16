## Decisions

1. **Button.** `finishButtonOf(libraryOpen, runs)` keeps the `FinishProps` shape: `off` without a library, else
   the kit's `finishOf` over the runs mapped to kit cards, plus `onPress: openFinish`. Steps come from `stepOf`,
   `publishStep` and `exportPhaseLabel`. A publish that ends `unconnected` is rest (§10).
2. **Toasts.** `startHiddenToasts()` listens to `onHiddenEnd` and calls `say` with key `TOAST_KEY[run]`:
   - done: tick, `status.done` (website: `savedTo(distOf(folder))`), `Show`;
   - failed: triangle, `failed` plus the models' reason (Publish reads the bucket via `loadFinishHosting`).

   Opening the sheet takes all three keys. The done toast's own 8 s timer waits while `.pk-toasts` holds the
   pointer or focus, because the queue keeps action toasts. `Show` records the run, then opens the sheet.

3. **Mount.** `FinishHost` starts the toasts once; no `src/polka/editor/**` edit.
4. **Card in view.** After the sheet's autofocus, `OpenSheet` picks a card: the wanted run, else the first result,
   else the first running card. It scrolls that card's `.pk-out` with `block: 'nearest'`. A result card also
   takes focus (`[data-autofocus]` or `.pk-link`).
5. **UI.** Kit parts reused unchanged (`FinishButton`, `Toast`); no new tokens. `ui-review` runs before push.

## Touch-set & Test Plan

| File                                     | Change / tests                                                |
| ---------------------------------------- | ------------------------------------------------------------- |
| `src/polka/finish/useFinishButton.ts`    | + test: off, rest, run, lower of two, warn, unconnected, open |
| `src/polka/finish/hiddenToasts.ts`       | new + test: done/fail per run, 8 s, held, opening, Show       |
| `src/polka/finish/FinishHost.tsx`        | + test: card focused and scrolled, R5                         |
| `e2e/polka-finish-toasts.spec.ts`        | new: R1–R8                                                    |
| `docs/roadmap/P5/polka-finish-toasts.md` | item filled from the brief                                    |
