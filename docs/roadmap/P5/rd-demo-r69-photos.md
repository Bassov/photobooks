# rd-demo-r69-photos

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-r69-photos
Status: done

## Scope

- [x] M229 (Round 69, `rd-demo` Designer parity 2026-12-08, review M226, kit only, `uikit/next/`): photographs on
      the paper are drawn from the 160 px tiles and look soft (demo Arrange spread `tiles/salt-water-07` 160 px shown
      393 px wide, Design 300, Preview 368; the same on stage pages `pasteboard-workspace` and `designed-spread`).
      Where the paper draws a placed photo (`book/SpreadPaper` `Slot`, which the Design surface reuses) it loads the
      full-size file: a kit tile maps through the cover's `fullSizeOf()` to `./shelf/salt-water/<nn>-1600.webp`; a
      shelf library photo at `-160.webp` loads its `-640.webp`. Tiles stay for the tray, PhotoTile and thumbnails.
      Preview (rd-shelf `PreviewBook`) already draws at 640 and sharpens to 1600 on its own.
- **Browser check:** new `e2e/kit-next-demo-r69-photos.spec.ts` at 1440×900: in `#/demo` the paper photo in
  Arrange, Design and Preview has `naturalWidth ≥ 1200`, the same on stage pages `pasteboard-workspace` and
  `designed-spread`; tray tiles still load `tiles/` (naturalWidth 160).
