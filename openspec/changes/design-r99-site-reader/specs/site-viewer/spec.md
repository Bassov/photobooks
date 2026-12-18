## MODIFIED Requirements

### Requirement: Shelf reader

On `site.html`, Enter or a press on the book in hand SHALL read that book's `book.json` (beside its page, same
origin), keep the book in hand until the pages about to show are decoded and then open the kit's reader, each page
drawn by the product's page face. A `book.json` that does not come SHALL leave the book closed in hand with the
site's message `This book did not open`. On a phone a page with nothing on it SHALL not be a card; a page's card
SHALL span its frames clipped to the page, so the kit's reader brings a page whose picture sits inside margins
closer as it does its own books; there are no photo credits and the title card's author is the site's. The
reader's title SHALL be set in the kit's Newsreader, loaded by the site.

#### Scenario: Opening a book

- **WHEN** Enter is pressed on the book in hand of `site.html?books=8`
- **THEN** the reader opens at the book's title with the kit's bar, and → turns to its first spread

#### Scenario: A phone reader as the kit's

- **WHEN** a book with the kit Ruby's margins is opened on a 390 × 844 phone
- **THEN** its page, strip of spreads, page label and camera scale stand where the kit's Ruby has them
