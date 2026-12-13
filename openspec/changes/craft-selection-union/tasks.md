## Implementation

- [ ] 1. `editorSelection.ts`: union store, slice subscribe, `useEditorSelection`, unit matrix test.
- [ ] 2. Cover / endpaper / Book settings views over the union (same exports).
- [ ] 3. `frameSelection.ts` frames part over the union (derived source cache, no own listeners).
- [ ] 4. `Inspector.tsx` one union subscription + one switch.
- [ ] 5. e2e top-bar case with a paint check.

## Manual test scenarios

1. Select a frame, click the book title: handles disappear, Inspector shows Book settings; click the frame: Photo inspector returns.
2. Click the cover row, then an endpaper row, then a spread frame: canvas and Inspector follow each pick.
