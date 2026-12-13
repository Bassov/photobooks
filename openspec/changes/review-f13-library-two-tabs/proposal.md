## Proposal

Roadmap: `docs/roadmap/P5/review-f13-library-two-tabs.md` (scope / Done when / Browser check).

### Scope out

- `deleteBookInLibrary`: never writes `library.json`; left out.
- Two tabs editing the same entry: last write of it wins.

### Delta / Risk

- `updateLibrary` takes a change of the stored file; whole-meta writes are test-only (lint).
- Security: the channel posts a constant, payload-free same-origin notice; the lock name is the folder name, a key only.
