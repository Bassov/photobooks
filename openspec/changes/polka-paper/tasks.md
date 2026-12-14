## Implementation

- [x] 1. `SpreadView` `chrome="none"` + CSS rule; `SpreadView.none.test.tsx`.
- [x] 2. `paper/frames.ts` + `frames.test.ts`.
- [x] 3. `paper/usePaper.ts`, `paper/Paper.tsx`, `paper/paper.css` + `Paper.test.tsx` (single page sides, slots per kind).
- [x] 4. `paper/PaperPhoto.tsx` + test.
- [x] 5. Test page `paper/testing/` + the `mountPolka.tsx` line.
- [x] 6. `e2e/polka-paper.spec.ts` W1–W5.

## Manual test scenarios

1. `?ui=polka` on a `VITE_TEST_FIXTURES=1` build, `window.__polkaPaper.show()`: the new paper beside the old one, the photo alike, no placeholder sign, no hatch, no fold, no page shadow.
   - manual-qa: blocked at the welcome screen (the header intercepts the start-session click; harness issue, before `show()`). Evidence instead: `e2e/polka-paper.spec.ts` 7/7 passed on this branch (W1 photo pixels equal to the old paper's, no placeholder, hints or fold, slots at the frames' boxes; W2–W5).
