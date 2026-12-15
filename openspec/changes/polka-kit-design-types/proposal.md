## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-design-types.md` (scope / Done when / Browser SoT). Spec: `rd-prod-w3` §3, KD1 row.

### Scope out

- `DesignSurface/**`, `CarriedCopy/**`, `CropBox` beyond import paths (KD2); `demo/typing.ts` (KD3); Inspector (KD4, KD5); product numbers (KD6).
- `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/src/masters/**`: unedited; a needed line goes in the PR body.

### Delta / Risk

- Pure move: demo modules re-export every moved name, so no caller outside `uikit/src/design/` changes and no pixel moves (kit e2e unedited is the proof).
