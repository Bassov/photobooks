## Implementation

- [x] 1. `useCoverText.ts` + unit test: the four states, keep / Esc, one `setCoverText` step per session
      (`useCoverText.test.ts`, ca1834c5).
- [x] 2. `SpineHost.tsx` (the spine's `SpinePlace`) and `CoverScreen.tsx` wiring the title, back and spine places
      (`CoverScreen.test.tsx`, ca1834c5).
- [x] 3. `CoverFaceHost.tsx` `face` prop for the Back cover cell (`CoverFaceHost.test.tsx`, ca1834c5).
- [x] 4. `e2e/polka-cover-text.spec.ts`: X1–X3 against the kit's scenarios (7 passed locally, ca1834c5).

## Manual test scenarios

1. `?ui=polka&testLibrary` → whole book → Cover: click the title, type, click elsewhere; Ctrl Z returns the old
   title in one step; the undo button says `Undo Edit cover text`.
2. Type in the back text, press Esc: the old words return, nothing to undo.
3. Click the spine, type in its field, Enter: the spine shows the words.

`pnpm agent manual-qa`: problem (harness) — all three "expected editor-shell visible / observed missing": the
harness waits for the old tree's shell, `?ui=polka` has none. Covered instead by `e2e/polka-cover-text.spec.ts` X3
(title Enter, back click-away, spine Enter, `Undo Edit cover text`, Esc keeps the words, three Ctrl Z steps) and the
`CoverScreen` unit tests (spine Enter / Esc).
