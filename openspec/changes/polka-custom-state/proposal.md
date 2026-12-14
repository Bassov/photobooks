## Proposal

Roadmap: `docs/roadmap/P5/polka-custom-state.md` (scope / Done when); rd-prod-w2 spec §10 P16a (caller P16b).

### Scope out

- UI (`Custom` tile, Save as template): P16b.
- Rotation, crop and z of a frame: only the box counts.

### Delta / Risk

- Core only: `isCustom` in `src/core/templates/customState.ts`, re-exported from `src/core/index.ts` for P16b.
- Optional `saved` list: P16b ties spreads to saved templates; a saved id it lacks reads custom.
