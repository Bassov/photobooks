# rd-start-r54-tile-face

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-r54-tile-face
Status: done

## Scope

Redesign program stage `rd-start`, cfix round 54 (Designer parity 2026-12-07, NOT PASS; Musts M184–M185): kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-start` 4.1 (the book tile). Owner decisions D8, D9, D10.5 / D10.11.

- [x] M184: the book tile's title, the line under it and the tile's menu rows are set in Schibsted Grotesk, not Newsreader. The tile root class `pk-book` is also the type role `.pk-book` (`styles/type.css`); the tile gets its own class `pk-booktile`, the type role stays. Every other component root is checked for the same clash with a type-role class name; each one found is listed in the PR body
- [x] M185: the `recents-home` feature page Edges no longer show `Still to come on this page: …`
- **Browser check:** `/uikit/next/#/full/recents-home` at 1440 × 900: the tile title `Oahu, February 2026` reads in Schibsted Grotesk 600 14 px, the line under it 400 11.5 px; the tile's `…` menu rows 13 px / 500 Schibsted; `#/feature/recents-home` has no `Still to come` line
- **Done when:** new `e2e/kit-next-start-r54-tile-face.spec.ts` green: title face Schibsted Grotesk, 600 14 px, 137.34 ±0.5 wide, 18 tall at tile y 171.75 ±0.5; line 400 11.5 px, 150 ±0.5 wide at tile y 194.34 ±0.5; menu rows 13 px / 500 Schibsted; no `Still to come` line; every `e2e/kit-next-start-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
