## Proposal

Roadmap: `docs/roadmap/P5/review-f6c-heic-print.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- No libheif decoder.
- `src/polka/finish/**` untouched (redesign lane).
- `printSkippedText` (after-export row) unchanged.

### Delta / Risk

- New warning rules `asset-unreadable` / `cover-asset-unreadable`; the decode probe runs in the PDF worker.
