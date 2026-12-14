## Implementation

- [x] 1. `useMakeBook.ts` + unit test: dialog, drop handle, results, one making at a time. (`src/polka/start/useMakeBook.test.ts`, c149e2ca)
- [x] 2. `NoPhotos.tsx`; `StartFrame` takes `drop`. (e2e M3/M4/M6, c149e2ca)
- [x] 3. `FirstRunScreen`: A02 button, drop (lift), no-photos; `BooksScreen`: `New book…`, drop, no-photos. (`FirstRunScreen.test.tsx`, `BooksScreen.test.tsx`, e2e M1/M2/M5, c149e2ca)
- [x] 4. `e2e/polka-book-from-folder.spec.ts` M1–M7; "off" lines in the two start specs and unit tests. (7/7 local, c149e2ca)

## Manual test scenarios

1. `/?ui=polka`, choose the library folder, `Choose a photo folder…` with an empty folder → "No photos" screen; `Back to your books` → A02.
2. A02 `Choose a photo folder…` with a folder of JPEGs → the editor stand-in; back on Start the book is named after the folder.
3. Carry a folder over A02: the frame shows and the book lifts; Esc takes the frame away.

manual-qa: 1–3 problem: the harness click on `start-session` times out at the welcome screen (header intercepts; known harness problem). Covered by `e2e/polka-book-from-folder.spec.ts` M3 (1), M1/M2 (2), M6 A05 (3), 7/7 green locally.
