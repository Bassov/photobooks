## Proposal

Roadmap: `docs/roadmap/P5/fv2-no-book-bak.md` (scope / Done when). Owner decision 2026-12-12: «book.json.bak больше не писать».

### Scope out

- Deleting or migrating `.bak` files already on disk (user data stays; no prod users).
- The `book.json` file-name leak (factory plan v2 finding 10) and other code-read findings.

### Delta / Risk

- Saves overwrite `book.json` through the writable-stream commit only; no reader of `.bak` exists, so no recovery path is lost (grep: `src/`, `e2e/`, `scripts/` have no `.bak` reader).
- Security: no new File System Access surface, permission or path; the change only removes a write, and `book.json` still goes through the same writable-stream commit.
