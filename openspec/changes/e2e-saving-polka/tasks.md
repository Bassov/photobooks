## Implementation

- [x] 1. `e2e/polka-saving-autosave.spec.ts`: autosave and unsaved edits (typed text kept through a reload, Ctrl S in the field, an edit right before a reload). Evidence: 4 tests green; red with `writeBookJson` / `saveBook` writing nothing.
- [x] 2. `e2e/polka-saving-reopen.spec.ts`: open-save persistence (Ctrl S then reload keeps the photos and the frame, a session book adopted into a library, a fresh session opens the saved library). Evidence: 4 tests green; red with no `book.json` written.
- [x] 3. `e2e/polka-saving-two-tabs.spec.ts`: templates, print shops and site settings written in two tabs both stay. Evidence: 3 tests green; red with the `library.json` change channel silenced.
- [x] 4. `e2e/polka-saving-access.spec.ts`: no regrant or lock on an empty start, Allow access restores the book, a book locked elsewhere is not opened. Evidence: 3 tests green; red with the lock ignored, the regrant a no-op, an empty start asking for access.
- [x] 5. `e2e/polka-saving-titles.spec.ts`: title rename in the bar and on the tile kept through a reload, the untitled book, Esc keeps a title. Evidence: 3 tests green; red with no `book.json` written.
- [x] 6. `e2e/polka-saving-history.spec.ts`: Undo / Redo off on an untouched book, a placement one step; Delete after leaving frames for the cover. Evidence: 4 tests green; Undo tests red with `undoBook` a no-op and the button never off; the cover-delete pair stayed green under the breaks tried (PR body).
- [x] 7. Polka specs said to cover: `polka-start-first-run` F7 (start stays usable, no page error), `polka-design-copy-draw` F9 (menu Lock, a locked frame refuses a drop). Evidence: green; F7 red with the first step off under the toast, F9 red with `takesPhoto` ignoring the lock.

## Manual test scenarios

N/A (no interface change).
