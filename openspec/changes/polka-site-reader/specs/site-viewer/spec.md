## ADDED Requirements

### Requirement: Shelf reader

On `shelf.html`, Enter or a press on the book in hand SHALL read that book's `book.json` (beside its page, same
origin), keep the book in hand until the pages about to show are decoded and then open the kit's reader, each page
drawn by the product's page face. A `book.json` that does not come SHALL leave the book closed in hand with the
site's message `This book did not open`. On a phone a page with nothing on it SHALL not be a card; there are no
photo credits and the title card's author is the site's.

#### Scenario: Opening a book

- **WHEN** Enter is pressed on the book in hand of `shelf.html?books=8`
- **THEN** the reader opens at the book's title with the kit's bar, and → turns to its first spread
