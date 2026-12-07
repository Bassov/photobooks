## Proposal

Roadmap: `docs/roadmap/P5/rd-masters-row-menu.md` (SoT). UI ref: `uikit#/feature/masters-row`.

### Scope out

- Rename, roving focus, Del / Shift F10, the long name (M4); carry, fold (M5).
- `uikit/src/**`, `src/**`, `uikit/next/src/ui/**`, `book/**` (read only).

### Delta / Risk

- A disabled row leaves React Aria's arrow order: the off `Delete` carries its sentence as a description (Spec 4.1 fallback).
- No empty state (a book always has a master); no new scrollport, no page scroll. Observables: the roadmap Done-when.
