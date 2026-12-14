## Proposal

Roadmap: `docs/roadmap/P5/polka-frame-style-name.md` (scope / Done when SoT).

### Scope out

- Any UI that sets or shows the name (editor callers keep today's words).
- Renaming an existing style (`editFrameStyle` stays look-only in intent).

### Delta / Risk

- Optional `name` on a book frame style; no schema version step (additive optional field, old books parse unchanged).
