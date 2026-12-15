# grid-inherit-pixels-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item grid-inherit-pixels-flake
Status: done

## Scope

- [ ] `e2e/layout-grids-parent-inherit.spec.ts` "a two-page spread paints the Master A grid on both pages, over every frame" fails intermittently in CI (#1247 run 49640396200 shard 11/16 twice, #1248 once): the re-"on" pixels after grid off → on differ from the first "on" sample. Cause: the first sample can land before the frame photos swap from the asset preview (painter fixture: 8 px SVG, no `data-tier`) to their display tier (`data-tier="1280"` blob), which paints the photo ±1 per channel. Fix: the spec waits on the product's readiness signal (`data-tier` covering the frame's device-px long edge, image decoded) before the first sample, via a shared `e2e/fixtures/framePhotosReady.ts`; the same wait goes into every painter spec that samples frame photos with `pixelsAt` (`principles-cover-delete-hidden.spec.ts`). No tolerance, retry or sleep.
- **Browser check:** the test passes 30/30 with `--repeat-each=30 --workers=8` and `--workers=12` (before: 6/30 and 20/30 failed at 8 workers).
