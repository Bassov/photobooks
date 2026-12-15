# polka-kit-preview-book

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-preview-book
Status: done

## Scope

`[prep]` KH4 of `rd-prod-w8` (spec §3 KH4 row and the Done lines under the table; §10/§11 lane tables; §12; lane
`kit-shelf`). No pixel changes: if a seam changes a pixel, the seam is wrong, not the baseline. Only
`uikit/src/shelf/PreviewBook/**`, the one call line in `uikit/src/book/demo/SessionPreview.tsx` and
`uikit/src/frame/Preview/PreviewHost*` if it reads the demo. Off limits: `src/polka/kitShelf.ts`,
`scripts/check-polka-tree.mjs` (#1196), `.dependency-cruiser.cjs`, `knip.json`, `src/shelf/**`, `src/site/**`,
`uikit/src/ui/Picture/**`, `uikit/src/design/**`, `uikit/src/shelf/site/**` (read only),
`uikit/src/{cover,finish,start,settings}/**`.

- [x] `PreviewBook/preview.ts`: `PreviewOptions` takes `book`, `photosById`, `author`, `face?` (KH2's
      `RenderOptions.face`, passed to the hand's `Book3D` and to the reader) and `root?` (KH3's `ReadingOptions.root`,
      what goes full screen) by value; nothing in `preview.ts`'s closure reads the sample or the demo. The sample's
      values come from `PreviewMount.tsx` and `SessionPreview.tsx`.
- [x] `frame/Preview/PreviewHost*`: untouched if it does not read the demo.
- [x] `book/SpreadPaper/paperTone.ts` (one import line): only if the closure test finds a `demo/` module through it.
- **Browser check:** none beyond the kit e2e below (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- Unit tests: `face` given → the Preview's pages are the face's elements (no kit slots / folios); `root` passed to
  fullscreen; no import of `sample/**` or `demo/**` in `preview.ts`'s closure.
- Kit e2e for the Preview (`git grep -l "preview" e2e/kit-next-shelf-* e2e/kit-next-frame-* e2e/kit-next-demo-*`)
  pass unedited.

## Done

- `PreviewOptions.face` reaches `Book3D` (the hand) and `createReader` (the reader); `root` reaches the reader as
  `ReaderOptions.fullRoot` (its default, the Preview's site root, unchanged). `PreviewMount.tsx` and
  `SessionPreview.tsx` pass neither, so the kit draws as before; neither file needed an edit.
- `PreviewHost.tsx` imports only `./Preview` (which imports `ui/Button`, `ui/Icon`): it reads no demo, untouched.
- The closure test found `cover/demo/tone.ts` (a one-line `export * from "../tone"`) through `engine.ts` →
  `book/SpreadPaper/paperTone.ts`; `paperTone.ts` now imports `cover/tone.ts` directly (same symbols).
