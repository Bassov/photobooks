## Proposal

Roadmap: `docs/roadmap/P5/polka-live-spread.md` (scope / Done when SoT).

### Scope out

- No `{spread}` chip: `src/editor/liveCaption.ts` `LIVE_TOKENS` stays as is.
- No folio-style numbering (Start at / roman): `{spread}` follows the pager's `pageLabel`, not the page-number folios.

### Delta / Risk

- `{spread}` changes from the 1-based spread index to the pager's pages (`2–3`); stored templates are untouched, only their resolved text changes. A spread not in the book prints empty.
