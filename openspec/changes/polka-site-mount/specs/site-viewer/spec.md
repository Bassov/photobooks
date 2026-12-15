## ADDED Requirements

### Requirement: Shelf entry

`shelf.html` SHALL mount the kit's shelf from the product's site data in a bundle of its own (no module of `src/polka`,
`src/ui`, `src/editor`, no three.js; React only in the page faces' lazy chunk), the site root as the window's box. With
no `#site-data` it SHALL show the sample site, and `?books=<n>` the first n books of the kit's sample sets. Cover
titles SHALL use Inter Variable or Lora Variable; the chrome keeps the kit's face; no app setting is read.

#### Scenario: Eight sample books

- **WHEN** `shelf.html?books=8` is opened at 1440 × 900
- **THEN** the header, the eight books, the label, the count and the footer stand where the kit's `8 books` has them
