## Implementation

- [ ] 1. `useMakeBook.ts` + unit test: dialog, drop handle, results, one making at a time.
- [ ] 2. `NoPhotos.tsx`; `StartFrame` takes `drop`.
- [ ] 3. `FirstRunScreen`: A02 button, drop (lift), no-photos; `BooksScreen`: `New book…`, drop, no-photos.
- [ ] 4. `e2e/polka-book-from-folder.spec.ts` M1–M7; "off" lines in the two start specs and unit tests.

## Manual test scenarios

1. `/?ui=polka`, choose the library folder, `Choose a photo folder…` with an empty folder → "No photos" screen; `Back to your books` → A02.
2. A02 `Choose a photo folder…` with a folder of JPEGs → the editor stand-in; back on Start the book is named after the folder.
3. Carry a folder over A02: the frame shows and the book lifts; Esc takes the frame away.
