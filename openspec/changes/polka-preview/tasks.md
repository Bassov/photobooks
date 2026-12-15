## Implementation

- [x] 1. Door: `kitShelf.ts` lines + `KIT_SHELF_MODULES` (+ tests).
- [x] 2. `previewStore.ts` + `previewBook.ts` (+ unit tests).
- [x] 3. `PreviewPage.tsx` faces with the editor's pictures (+ unit test).
- [x] 4. `PreviewLayer.tsx` / `PreviewOpen.tsx`: layer, inert, keys, focus (+ unit test).
- [x] 5. `previewTestApi.ts` + the `mountPolka.tsx` seam line (+ unit test).
- [x] 6. `e2e/polka-preview.spec.ts` V1–V6.

## Manual test scenarios

1. `?ui=polka&testLibrary`, `__polkaPreview.open()`: the book in the hand, the hint; `Open the book` opens the reader
   (`Close the book`, no `Copy link`); Esc closes the reader, Esc again returns to the editor as left.
2. Zoom a spread: Esc three times (zoom → reader → Preview); Delete / Ctrl+Z inside the Preview change nothing.

Evidence: e2e `polka-preview.spec.ts` V1–V6 (6 passed, local) walks both scenarios: V1–V2 (scenario 1), V4–V5
(scenario 2); manual-qa is not run (the harness is blocked at the welcome screen; see the PR).
