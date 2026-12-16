## ADDED Requirements

### Requirement: Shelf page without scripts

`renderSitePage` SHALL write a site page as a string with no DOM and no React: today's head, the site's root with the
kit's shelf markup, on every page a `<noscript>` with the kit's no-script page in a root of its own, then
`#site-data`. Texts and addresses SHALL be escaped; the no-script markup SHALL hold no `style` attribute and no script.

#### Scenario: Eight books, scripts off

- **WHEN** a written shelf page of eight books is opened at 1440 × 900 with JavaScript disabled
- **THEN** the header, the line, the list of titles (catalog order, linked to their pages) and the footer stand within
  0.5 px of the kit's `No script`, and a wheel turn scrolls a page of a hundred books

#### Scenario: A book's own page and an empty shelf

- **WHEN** a book's page or a shelf with no books is opened with JavaScript disabled
- **THEN** the book's title, the label's facts and a `Shelf` link back show, or `No books on this shelf yet.` alone

### Requirement: Tab title while a book is open

While the site's reader holds a book open the tab SHALL read that book page's title, and the home's once it closes.

#### Scenario: Open and close

- **WHEN** a book is opened on the shelf and closed again
- **THEN** `document.title` is `<book> · <site>` while open and the site's title after
