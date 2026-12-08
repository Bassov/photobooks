# rd-cover-r65-face

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-r65-face
Status: done

## Scope

Redesign program stage `rd-cover`, round 65 (Designer parity 2026-12-08, NOT PASS; Designer M202, M203, M206 = tracker M205, M206, M209), kit only, new tree `uikit/next/` only. The Cover's front and the endpaper's photo are drawn from the 160 × 106 tiles and come out blurred; the front title of _Photo all over_ stands 0.4 em of its own size too low (the Studio's `.pb-cover-low` keeps an empty year line, margin-top 1.4cqw: 37.19 tall vs the kit's 28.17); rd-cover-2 5 CV37–CV43 are missing on `cover-editor`.

- [x] M205: the cover's photo (`cover.ts` `PHOTO`), a tile picked by Replace or dropped (`useCoverPhoto`), and an endpaper's photo (`endpaperPhotoOf`) take the photo's full-size file `shelf/salt-water/<nn>-1600.webp` (`CoverPhoto/fullSize.ts`); the tray keeps its tiles
- [x] M206: `.pk-cover-A .pk-cover-low` keeps the year line's room (`padding-bottom: 1.4cqw`); `finish/BookSide`'s own copy of that rule goes
- [x] M209: `cover/scenarios/cover-editor/37-cover-dark-text.ts` adds CV37–CV43 as rd-cover-2 5 names them (CV39 the sunset, salt-water 38, with a white title; CV43 the keyboard's focus on the back's text)
- [x] `e2e/kit-next-cover-r65-face.spec.ts` (1440 × 900): `naturalWidth` ≥ 1600 in every Cover-view scenario and in `endpapers` With a photo (selected), painted sharper than the tile; title top 530.52 on 120 pages, `.pk-cover-low` 37.19; the Cover cell's title 82.10 under its face's top (parity's 221.11 on a face at 139.01); CV37–CV43 in order between 36 and 44, CV39 light box, CV40 ink box, CV43 yellow ring by Tab, painted
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=120 pages` at 1440 × 900: the front photo sharp, the title at y 530.52; `#/full/endpapers?scenario=With a photo`: the sheet sharp; `cover-editor` Dark colour: keyboard focus on a text: the yellow ring on the back's text
- **Done when:** `e2e/kit-next-cover-r65-face.spec.ts` and the changed cover specs (`-photo`, `-drop`, `-endpaper-photo`) green; finish book-side specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
