## Proposal

Roadmap: `docs/roadmap/P5/rd-finish-options.md` (scope / Done when / Browser). Design: Designer spec `rd-finish` §3, §4.3, §6 N3.

### Scope out

- Growth, forms, scrolling (N4); runs (N5); uploads (N6); Finish button (N7).
- `ui/**`, `pages/**`, `uikit/src/**`, `src/**` untouched.

### Delta / Risk

- UI observables (closed summary, open body, booklet / bleed-off interaction, cover rows gone) locked by e2e. No page-level scroll; the sheet keeps N1's `overflow: hidden`.
