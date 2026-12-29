## ADDED Requirements

### Requirement: A lost photo list is said on open

When `book.json` has `photoList` and the list is missing, not JSON, of another version or of another book, the load SHALL mark the book (worker reply `listLost: true`, kept on the main thread's book), and the editor SHALL open it with one line on the table's status line: "The photo list could not be read. Photos on your pages are safe." (it takes the place of the open's `Book restored…` sentence). A book without `photoList`, or whose list was read, SHALL open without it.

#### Scenario: A lost list opens with the line and the tray fills again

- **WHEN** a book whose `book.json` has `photoList` opens and `photos.json` is not there
- **THEN** the line shows on the table, the folder rescan fills the tray again, and every photo has its date
