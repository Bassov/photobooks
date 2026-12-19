## Proposal

Roadmap: `docs/roadmap/P5/design-r128-title-book-token.md` (scope / Done when / Browser).

### Scope out

- `{title}` keeps its meaning (the named photo's title, else the book's): old editor text prints as today.
- `uikit/**`: the kit already prints the book's title.

### Delta / Risk

- New template token `{bookTitle}`; Polka's `Title` chip reads and writes it. A Polka frame saved earlier with `{title}` shows it as plain words in the field (no chip) and prints as before.
