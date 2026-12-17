## Implementation

- [ ] 1. `design/text/fromPhoto.ts` + unit tests (order, labels, empty value, `—` anchor).
- [ ] 2. `design/text/TextPanel.tsx` + unit tests (style, align, field stay, Insert, From photo one step, hidden).
- [ ] 3. `design/panel/slots/Text.tsx` mounts `TextPanel`; `slots.test.ts` drops Text from the stand-ins.
- [ ] 4. `e2e/polka-design-text-panel.spec.ts`: X7 states vs the kit, paint, `Spread` in the PDF, `live-captions`
      behaviours with a place.

## Manual test scenarios

1. `?ui=polka&testLibrary`, Design, a text frame picked: Body / Title / Caption and the three aligns change the page.
2. Insert `Caption` while typing on the page: a chip in the field at the caret, the caption on the page; Ctrl Z once.
3. `From photo`: rows `Photo on page N`; another row re-points the words; Ctrl Z once takes it back.
