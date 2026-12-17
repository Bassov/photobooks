## Implementation

- [x] 1. `design/text/fromPhoto.ts` + unit tests (order, labels, empty value, `—` anchor) — `fromPhoto.test.ts`, 9b3e9cc7.
- [x] 2. `design/text/TextPanel.tsx` + unit tests (style, align, field stay, Insert, From photo one step, hidden) —
      `TextPanel.test.tsx` (25), stryker 100 %, 9b3e9cc7.
- [x] 3. `design/panel/slots/Text.tsx` mounts `TextPanel`; `slots.test.ts` drops Text from the stand-ins — 9b3e9cc7.
- [x] 4. `e2e/polka-design-text-panel.spec.ts`: X7 states vs the kit, paint, `Spread` in the PDF, `live-captions`
      behaviours with a place — 11 passed locally.

## Manual test scenarios

1. `?ui=polka&testLibrary`, Design, a text frame picked: Body / Title / Caption and the three aligns change the page.
2. Insert `Caption` while typing on the page: a chip in the field at the caret, the caption on the page; Ctrl Z once.
3. `From photo`: rows `Photo on page N`; another row re-points the words; Ctrl Z once takes it back.

`pnpm agent manual-qa` (2026-12-17): problem, all three "expected editor-shell visible / observed missing": the
generic smoke waits for the old editor's shell and does not reach `?ui=polka` Design. Each scenario is driven in
`e2e/polka-design-text-panel.spec.ts` instead: 1 "Style and Align: one step each, the page follows"; 2 "a part lands
at the page's caret; `Spread` prints the pages; one step with the typing"; 3 "From photo, the list open" (row pick,
one Undo) — all OK locally.
