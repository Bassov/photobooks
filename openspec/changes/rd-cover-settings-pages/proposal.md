## Proposal

Roadmap: `docs/roadmap/P5/rd-cover-settings-pages.md`. UI ref: Designer spec `rd-cover` §4.6, §4.7, §6 C13.

### Scope out

- The print shop (C14), `kit-next-widths` (C15), C22.
- `uikit/src/**`, `src/**`; rd-book's `BookDemo`, `bookOps`, `ui/Toast` read-only.

### Delta / Risk

- rd-book's frame keeps its spreads from its start, so the settings demo owns the book (see design).
- e2e observables: empty-ish Show off (rows disabled, values kept); happy stepper ends + toast + Undo; Endpapers cells leave/return in 240 ms (paint).
