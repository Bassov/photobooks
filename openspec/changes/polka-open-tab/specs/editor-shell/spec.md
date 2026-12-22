## ADDED Requirements

### Requirement: Tab title names the open book

While a book is open in the editor (either interface) the document title SHALL be `<book title>, Polka` (the display title for an untitled book) and SHALL follow a rename at once; on every other surface it SHALL be `Polka`.

#### Scenario: Open, rename, leave

- **WHEN** the user opens a book, renames it, then goes back to the library
- **THEN** the tab title reads `<book>, Polka`, then the new name, then `Polka`
