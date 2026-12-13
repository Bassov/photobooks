## Proposal

Roadmap: `docs/roadmap/P5/craft-library-field-store.md` (scope / Done when SoT).

### Scope out

- Cross-tab locking; callers of the three stores stay unchanged.

### Delta / Risk

- The three stores share one queue, so a store's write can no longer drop another's field. No spec delta.
- A hung write now delays the other stores' writes too.
