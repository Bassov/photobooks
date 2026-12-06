## Proposal

Roadmap: `docs/roadmap/P5/rd-cover-font-adding.md`; Designer spec `rd-cover-1` §6 C17.

### Scope out

- Refusals (C18); an unloaded font, the wrong button (C19).
- `uikit/src/**`, `src/**`.

### Delta / Risk

- `CoverDemo` wiring (start fields, the answer, one Undo step), named in the PR body.
- UI observables: happy (sample added), busy (CV22), scroll at 1280 × 720 (rows only, no page scroll).
- Security: a chosen file is read client-side only, never uploaded; a face that fails to load is dropped.
