## Proposal

Roadmap: `docs/roadmap/P5/rd-book-custom-sheet.md` (scope / Done when / Browser SoT). Design SoT: rd-book-1 spec 2.5, scenario 11 (`04c`).

### Scope out

- The whole book's cell: B24 `rd-book-custom-cell`.
- Prod (`src/`), the old kit, template persistence.

### Delta / Risk

- e2e locks: Custom line, no tile pressed; Save → `Template 3` pressed, bar tile renamed; non-Custom line as accepted.
- The spread–template tie is demo state in `BookDemo`; it ends on leaving Arrange or deleting the template.
