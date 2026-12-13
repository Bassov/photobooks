## Proposal

Roadmap: `docs/roadmap/P5/review-f9-relink-memory.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- Worker `returnSource` / `sourceBuffer` stays in `src/photo/` (unused after this; removal is separate).
- FSA and decode-path body reads.

### Delta / Risk

- No spec delta: the asset-source identity contract already holds; tests lock it.
- A seeded File changed or removed on disk reads new bytes, or returns `not-found`, in `readForHash`.
