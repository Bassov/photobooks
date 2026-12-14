# polka-kit-cover-model

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-cover-model
Status: done

## Scope

`[prep]` KC1 of `rd-prod-w5` (spec §2 R1, §3 KC1 row; lane `kit-cover`). No pixel changes, no kit e2e edited.
Only `uikit/src/cover/**`. Off limits: `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`src/polka/**`, `uikit/src/book/**`, `uikit/src/frame/**`, `uikit/src/finish/**`, `src/editor/**`, `src/core/**`.

- [x] New `uikit/src/cover/types.ts`: `CoverDesign`, `Cover`, `CoverPhoto` (its own fields, no `book/demo/book`
      import; `tone?: string`), `CoverCrop`, `CoverFont`, `AddedFont`, `TextPlace`, `TypedPlace`, `PLACES`.
- [x] New `cover/designs.ts`: `DESIGNS`, `ASPECT`, `emWidth`, `setTitle`, `titleSize`, `titleCq`, `titleColour`,
      `spineText`, `weaveOf`, `titleFace(cover, faces)`, `fontOf(name, faces)`: the faces are an argument.
- [x] New `cover/shop.ts`: `Shop`, `SpineRule`, `mm`, `cm`, `shopLine`, `printedPages`, `spineMm`, `spineNote`,
      `shopWarnings(book, shop | undefined)`: the shop is an argument.
- [x] New `cover/fontWords.ts`: today's words, the fallback's name an argument.
- [x] Moved whole: `demo/tone.ts`, `demo/settings.ts`, `demo/fileKind.ts`, `demo/fontName.ts` → `cover/`; the
      `demo/` files re-export. `demo/cover.ts`, `fonts.ts`, `text.ts`, `shops.ts`, `spine.ts`, `fontWords.ts`
      re-export the new modules and pass the sample's faces, shops and fallback, under today's signatures.
- [x] Door lines in `src/polka/kitCover.ts`: not here (`check-polka-tree.mjs` is held by #1165); KC2 adds them.
- **Browser check:** none (no rendered change; the cover kit e2e specs pass unedited).

## Done when

- Unit tests: argument-driven `titleFace`, `fontOf`, `shopWarnings`, `spineMm`, `fontWords`.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the new
  modules hold no sample data or global reads; the cover kit e2e specs pass unedited.

## Done

- 2026-12-14: `cover/types.ts`, `designs.ts`, `shop.ts`, `fontWords.ts` (faces, shop, fallback passed in;
  `fontOf(name, faces)` is the face of a name, `titleFace` looks the picked face up through it); four modules moved
  up from `demo/` with re-exports; the demo keeps today's signatures (`fontOf(cover)`, `titleFace(cover)`,
  `shopWarnings(book)`, `fontWords(kind, file)`) over its sample. 12 cover kit e2e specs (90 tests) pass unedited.
  Door lines: KC2.
