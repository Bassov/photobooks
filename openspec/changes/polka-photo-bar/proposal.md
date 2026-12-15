## Proposal

Roadmap: `docs/roadmap/P5/polka-photo-bar.md` (scope / Done when / Browser SoT). UI ref `uikit#/feature/photo-bar`.

### Scope out

- Tray tiles: stand-in until P10 `polka-tray`; a test seam calls `choose` as a tile will.
- Missing-file bar: no relink model until P18.

### Delta / Risk

- UI observables (empty: no bar; happy: bar inside the photo's lower edge; interact: Zoom / Rotate / Caption /
  Replace / Remove / Esc) are asserted in `e2e/polka-photo-bar.spec.ts`.
