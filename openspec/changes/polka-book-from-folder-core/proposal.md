## Proposal

Scope / acceptance SoT: `docs/roadmap/P5/polka-book-from-folder-core.md` (`rd-prod-w1` §8 P07a; no UI).

### Scope out

- Start's screens (P07b) and the "Check for new photos" menu (P10).
- Saved book format; no spec delta (no user-visible change).

### Delta / Risk

- The old import path moves unchanged; drift is caught by the unedited `e2e/filmstrip*`, `photo-id-reopen-rescan` and the hook unit tests.
- Security: FSA handles are only read before the book exists; no new permission.
