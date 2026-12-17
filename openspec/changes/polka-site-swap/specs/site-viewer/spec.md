## MODIFIED Requirements

### Requirement: Shelf entry

`site.html` SHALL mount the kit's shelf from the product's site data in a bundle of its own (no module of `src/polka`,
`src/ui`, `src/editor`, no three.js; React only in the page faces' lazy chunk), the site root as the window's box, and
every exported and published site SHALL be written with this bundle (no three.js chunk, no `siteSystem` CSS). With
no `#site-data` it SHALL show the sample site, and `?books=<n>` the first n books of the kit's sample sets. Cover
titles SHALL use Inter Variable or Lora Variable; the chrome keeps the kit's face; no app setting is read. A catalog
entry without `design` (a site written before it) SHALL draw `designOf`'s default.

#### Scenario: Eight sample books

- **WHEN** `site.html?books=8` is opened at 1440 × 900
- **THEN** the header, the eight books, the label, the count and the footer stand where the kit's `8 books` has them

#### Scenario: An exported site

- **WHEN** a site exported from the editor is served and its home opened
- **THEN** the shelf shows its books; Enter opens the book in hand, → turns and `+` zooms, with no failed request
