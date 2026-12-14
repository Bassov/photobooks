## Proposal

Roadmap: `docs/roadmap/P5/polka-page-number-place.md` (scope / Done when; spec `rd-prod-w5` §4 P37a).

### Scope out

- Any UI (P37c wires Book settings' `Show` / `Position`); `stepWords.ts` (P09a, not on main).
- The PDF, templates, session and `src/polka/**`.

### Delta / Risk

- `pageNumbering.position` is optional and never written on open (R4); `setPageNumbering` keeps it.
- Book with no master: the op stores the book's place only, as today's inspector shows no master switch.
