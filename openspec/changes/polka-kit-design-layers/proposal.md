## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-design-layers.md` (scope / Done when SoT; Designer Spec rd-prod-w3 §3 KD2).

### Scope out

- Moving `demo/crop`, `TextFrame`, `MasterItem` out of the sample (KD3–KD5); product wiring (P22+).
- `scripts/check-polka-tree.mjs`, `knip.json`, `.dependency-cruiser.cjs` edits (held lines go in the PR body).

### Delta / Risk

- Kit-only split, no pixel change: same DOM order and classes; the built `uikit/dist/style.css` stays byte-identical.
