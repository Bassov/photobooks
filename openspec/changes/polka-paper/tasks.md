## Implementation

- [ ] 1. `SpreadView` `chrome="none"` + CSS rule; `SpreadView.none.test.tsx`.
- [ ] 2. `paper/frames.ts` + `frames.test.ts`.
- [ ] 3. `paper/usePaper.ts`, `paper/Paper.tsx`, `paper/paper.css` + `Paper.test.tsx` (single page sides, slots per kind).
- [ ] 4. `paper/PaperPhoto.tsx` + test.
- [ ] 5. Test page `paper/paperTestApi.tsx` + the `mountPolka.tsx` line.
- [ ] 6. `e2e/polka-paper.spec.ts` W1–W5.

## Manual test scenarios

1. `?ui=polka` on a `VITE_TEST_FIXTURES=1` build, `window.__polkaPaper.show()`: the new paper beside the old one, the photo alike, no placeholder sign, no hatch, no fold, no page shadow.
