## Implementation

- [x] 1. `editorSelection.ts`: union store, slice subscribe, `useEditorSelection`, unit matrix test (`src/editor/editorSelection.test.tsx`).
- [x] 2. Cover / endpaper / Book settings views over the union (same exports).
- [x] 3. `frameSelection.ts` frames part over the union (derived source cache, no own listeners).
- [x] 4. `Inspector.tsx` one union subscription + one switch (`bookLookUi2.test.tsx` updated to last-pick-wins).
- [x] 5. e2e top-bar case with a paint check (`e2e/selection-union.spec.ts`).

## Manual test scenarios

1. Select a frame, click the book title: handles disappear, Inspector shows Book settings; click the frame: Photo inspector returns.
2. Click the cover row, then an endpaper row, then a spread frame: canvas and Inspector follow each pick.

- problem (harness): `pnpm agent manual-qa` blocked at the welcome screen (`start-session` click intercepted by the header) for both scenarios; no product result.
- OK (e2e): scenario 1 = `e2e/selection-union.spec.ts` (handles gone in hit stack + paint, Book settings shown, frame click returns Photo).
- OK (e2e + unit): scenario 2 = related specs `design-r3-book-cover`, `design-inspector-book-cover`, `cover-editor`, `placed-badge`, `design-r10-inspectors` (76 passed) + 5×5 matrix in `editorSelection.test.tsx`.
- ui-review: no CSS / token / control change; a11y and states unchanged.
