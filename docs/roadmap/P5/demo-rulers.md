# demo-rulers

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-rulers
Status: done

## Scope

- [ ] Rulers paint their figures in the new kit's `#/demo` Design: the ruler `<svg>` spans its band (it measured 16×16 under the kit's base `svg` rule), ticks every 5 mm and figures every 50 mm show (rd-design Rulers: 22 px, figures 11 px `--ink-3`). Files: `uikit/next/src/design/Rulers/Rulers.tsx`, `Rulers.css`.
- **Browser check:** `e2e/kit-next-demo-fix-rulers.spec.ts`: in `#/demo` Design with Rulers on, each ruler's svg spans its band (top ruler ≥ spread width), ≥ 5 figures with non-zero boxes inside the band, ink at a figure; the same on the feature page; GR01 still passes.
