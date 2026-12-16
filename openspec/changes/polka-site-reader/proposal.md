## Proposal

Roadmap: `docs/roadmap/P5/polka-site-reader.md` (scope / Done when / Browser SoT; its kit-seam bullet). UI ref: kit
`site-lightbox`.

### Scope out

- The address, Copy link, full screen (P48b); the head (P47b); the exported site's swap (P49b).
- No kit look change; the shelf's ajar pages stay the paper (P47a).

### Delta / Risk

- Security: same-origin `book.json` only (`pageHref`); image URLs via `imageSrc`.
- UI: no page scroll; All pages scrolls only inside the kit's grid. Empty: `?books=1` end card without a next book;
  a failing `book.json` leaves the book in hand with one toast.
