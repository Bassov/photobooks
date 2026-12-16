## ADDED Requirements

### Requirement: Shelf address

On the new site an opened book SHALL `pushState` its page (`pageHref`), a turn SHALL `replaceState` the view's
`hashForSlide`, closing SHALL return to the home's address and Back / Forward SHALL close / open the book; a book
only taken in hand SHALL write nothing. A book's page opened directly SHALL show that book in hand and the reader
open at `slideForHash` (unknown → title). `Copy link` SHALL copy `location.href`; full screen SHALL be the whole page,
absent without `document.fullscreenEnabled`; there SHALL be no system Share.

#### Scenario: Reload keeps the view

- **WHEN** a book of a published shelf is opened, turned twice and the page reloaded
- **THEN** the same book is open at the same view
