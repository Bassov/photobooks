## Proposal

Roadmap: `docs/roadmap/P5/demo-wait-site-turn-flake.md` (scope / Done when / Browser SoT).

### Scope out

- `book/**`, `cover/**`, `design/**` (Round 89 lanes), `uikit/src/**`, registries (`pages.*`, `qa.mjs`).
- `core/arrival.ts` stays as #1071 left it (reused, not changed).

### Delta / Risk

- The reader's spring now advances by the frames' timestamps: turns under load get no longer, on fast machines nothing changes.
- A site `lost` failure is forced (forgotten on unmount); a real failure keeps the old `note` path.
