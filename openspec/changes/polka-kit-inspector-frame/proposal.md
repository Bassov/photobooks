## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-inspector-frame.md` (scope / Done when / Browser SoT). `[prep]` kit split; no
`src/` behaviour change, no spec delta.

### Scope out

- Door lines: `kitDesign.ts` only takes modules listed in `check-polka-tree.mjs` `DESIGN_MODULES` (off limits, #1211).
- `TextSection`, `GridSection`, `BackgroundSection`, `MasterSection` (KD5, wave 4); style ranges (KD6).

### Delta / Risk

- No pixel change: the demo wrappers pass the sample's tone, file and folder as before; the kit e2e for `pk-insp-*`
  runs unedited.
