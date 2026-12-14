## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-tray.md` (scope / Done when / Browser SoT).

### Scope out

- Door lines in `src/polka/kitFrame.ts`: `FRAME_MODULES` in `scripts/check-polka-tree.mjs` (off limits) pins them.
- Moving `TrayFrameDemo.tsx` to `frame/demo/`: six importers live in `uikit/src/book/**` (K3's lane).

### Delta / Risk

- Kit-only `[prep]`; no product behaviour, no spec delta. Risk: a tile's colour while its picture loads; every tray
  caller spreads `SAMPLE_PHOTOS`, which now carries the same `tone` `toneOf` gave.
