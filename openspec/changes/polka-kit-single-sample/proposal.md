## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-single-sample.md` (SoT). UI ref: kit `#/feature/single-pages`.

### Scope out

- Single cells, rows, carry, the ends' ops (KS3, KS4); the sheet on a page (KS6).
- `src/**`; no capability change (`skip_specs`).

### Delta / Risk

- `ends` absent draws the pair sample as today.
- e2e S1–S3: page 1 empty (no picker, Shuffle, Previous off); the last page's photo selected; ← opens 108–109,
  → does nothing. No page-level scroll; no scrollport in scope. Hidden screen: index counts stay.
