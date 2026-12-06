## Proposal

Roadmap: `docs/roadmap/P5/rd-cover-spine-text.md` (scope / Done when / Browser). UI ref: `uikit#/feature/cover-editor`.

### Scope out

- `book/**` (`CaptionField` as is), `frame/**`, `tone.ts`, `uikit/src/**`, `src/**`.
- Spines under 20 px; interface size (D8).

### Delta / Risk

- Kit-only, no spec delta. Observables: letters show on the spine as typed; Esc restores; one Undo step per kept edit; a cleared spine draws nothing.
- `CaptionField`'s `Caption` label is renamed in the wrapper.
