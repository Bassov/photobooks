## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-site-page.md` (scope / Done when / Browser / Perf SoT). Spec: `rd-prod-w8` §3 KH2.

### Scope out

- Product faces (`src/shelf/faces/**`, P46b) and who passes `face` from the editor's Preview (KH4).
- `reader.ts` counters and narrow sequence still read `spreads`: the reader opens a loaded book.

### Delta / Risk

- Every sample book's `page` equals `FORMATS[format]`, so `geom(book)` moves no pixel; with no `face` the render
  path is unchanged (kit e2e unedited).
