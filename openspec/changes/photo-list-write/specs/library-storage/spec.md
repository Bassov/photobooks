## MODIFIED Requirements

### Requirement: A book's photo list in its own file is read and joined

A `book.json` (version 11) MAY carry `photoList: { count }`: its full tray is then in `books/<bookId>/photos.json` (`{ version: 1, bookId, gallery, assets }`). Without the field the book is complete and any `photos.json` MUST be ignored. With it, load MUST join the list in the worker before validation: the list's order first, then tray photos only `book.json` has; for a photo in both the `book.json` record wins; a list photo named in `removedPhotos` is left out unless `book.json` has it. The list is checked row by row on its own: a row with no valid asset record is dropped, and a list that is missing, not JSON, of another version or another book opens the book with the photos `book.json` has. A list read that fails (permission, disk) MUST fail the load like a failed `book.json` read. The book list does not read `photos.json`.

#### Scenario: A split book opens with its full tray

- **WHEN** `book.json` has `photoList` and its tray photos, and `photos.json` lists every tray photo
- **THEN** load returns the book with the list's tray in the list's order

#### Scenario: A bad row or a broken list does not stop the open

- **WHEN** one row of `photos.json` is invalid, or the file is missing or not JSON
- **THEN** load succeeds without that row (or with only the photos `book.json` has)

#### Scenario: A failed list read fails the open

- **WHEN** `book.json` has `photoList` and reading `photos.json` fails with an error other than not-found
- **THEN** load fails with that error and nothing is written

### Requirement: Book serialization cost is benchmarked

The system SHALL include a vitest bench that serializes a 1000-asset book (same scale as the large-book core fixture) and records a time budget for that serialization. The bench MUST fail when the budget is exceeded. It SHALL also bench a page-edit save of a book with 8,333 tray photos: the whole book (the single-file save) against the small `book.json`, and MUST fail when the small file is 100 KB or more.

#### Scenario: Serialize 1000-asset book within budget

- **WHEN** the serialization bench runs against a 1000-asset book
- **THEN** serialization completes within the recorded budget

### Requirement: Reads survive an overlapping write

A library folder file read (`library.json`, `book.json`, `photos.json`, `published.json`) that overlaps a write to the same file (autosave, a settings commit, a second tab) SHALL return the whole old or whole new content, not fail with `NotReadableError`; it fails only when the file keeps changing across 4 reads.

#### Scenario: Write commits between snapshot and read

- **WHEN** a read takes its file snapshot and a write to that file commits before the read finishes
- **THEN** the read returns the newly written text

## ADDED Requirements

### Requirement: A book is saved as a small book.json and its photo list

The FSA adapter's `saveBook` / `createBook` SHALL write `photos.json` (the whole tray) first and `book.json` second: a whole version 11 book with only the photos it uses and `photoList: { count }`. Both are serialised before either opens; a failed list write MUST fail the save with `book.json` untouched. Both adapters SHALL return the book they were given.

#### Scenario: A failed list write loses nothing

- **WHEN** a save with a changed tray fails while writing `photos.json`
- **THEN** the save fails, `book.json` and `photos.json` are as before, and a reopen returns the previous book

### Requirement: The photo list is written only when the tray changed

`saveBook` SHALL write `photos.json` only when the book's `gallery` or `assets` is another object than at that adapter's last load of a `book.json` with `photoList` (list joined or lost) or its last finished write of the book. A book loaded from a `book.json` without `photoList` (an old library) MUST be split at its first save and never on open; `createBook` always writes both files.

#### Scenario: A page edit leaves the list alone

- **WHEN** a book with 8,333 tray photos is loaded and saved after a crop change on a page
- **THEN** only `book.json` is opened and written, under 100 KB, and a reopen returns the edited book with its full tray

#### Scenario: A lost list is not overwritten by a shorter one

- **WHEN** a book whose list was lost on open is saved with the same tray
- **THEN** `photos.json` is not written; a save after the tray changed writes that tray

#### Scenario: An old library is split at its first save

- **WHEN** a book from a `book.json` without `photoList` is opened and then saved
- **THEN** the open writes nothing, the save writes `photos.json` then a small `book.json`, and a reopen returns the same book
