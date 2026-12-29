## ADDED Requirements

### Requirement: A book's photo list in its own file is read and joined

A `book.json` (version 11) MAY carry `photoList: { count }`: its full tray is then in `books/<bookId>/photos.json` (`{ version: 1, bookId, gallery, assets }`). Without the field the book is complete and any `photos.json` MUST be ignored. With it, load MUST join the list in the worker before validation: the list's order first, then tray photos only `book.json` has; for a photo in both the `book.json` record wins; a list photo named in `removedPhotos` is left out unless `book.json` has it. The list is checked row by row on its own: a row with no valid asset record is dropped, and a list that is missing, not JSON, of another version or another book opens the book with the photos `book.json` has. A list read that fails (permission, disk) MUST fail the load like a failed `book.json` read. The book list does not read `photos.json`; saving writes the whole tray to `book.json` without `photoList`.

#### Scenario: A split book opens with its full tray

- **WHEN** `book.json` has `photoList` and its tray photos, and `photos.json` lists every tray photo
- **THEN** load returns the book with the list's tray in the list's order

#### Scenario: A bad row or a broken list does not stop the open

- **WHEN** one row of `photos.json` is invalid, or the file is missing or not JSON
- **THEN** load succeeds without that row (or with only the photos `book.json` has)

#### Scenario: A failed list read fails the open

- **WHEN** `book.json` has `photoList` and reading `photos.json` fails with an error other than not-found
- **THEN** load fails with that error and nothing is written
