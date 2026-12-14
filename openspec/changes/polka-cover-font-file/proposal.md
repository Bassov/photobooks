## Proposal

Roadmap: `docs/roadmap/P5/polka-cover-font-file.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- The picker, list, `Add a font file…`, toast, and wiring the print worker to the store's reader (P38c).
- Variable `.ttf`, `.ttc`, WOFF/WOFF2.

### Delta / Risk

- Security: a `book.json` file name reaches File System Access (a bare `.ttf`/`.otf` name in the book's folder, schema-checked); fontkit parses untrusted bytes in the PDF worker, a failure is `unread`.
