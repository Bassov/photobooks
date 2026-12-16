## Proposal

Roadmap: `docs/roadmap/P5/polka-masters-row.md`. UI ref: kit `#/feature/masters-row`.

### Scope out

- Tags, carrying (P31b); Master section (P31c); opening a master (P32a).
- No kit, door, core or `src/editor/**` edit; no spec delta.

### Delta / Risk

- `PlanHost` also passes `mode`; no page-level scroll, the row scrolls inside `.pk-flatplan`.
- Opening a book whose masters hold photos sends `moveParentPhotosToSpreads` (P30b, no step, idempotent).
