# polka-cover-fonts

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-fonts
Status: done

## Scope

`[prep]` gate P38a of `rd-prod-w5` (spec §4 P38a and P38b, §10; rd-cover-1 4.9.5). It decides by running code
whether a person's own title font can reach the cover PDF; the answers are this doc's `## Gate result` (the
proposal), and unit tests keep them true. Touches only `src/core/pdf/pdfFonts.ts`, its test and an OFL `.otf` fixture in
the existing test fixture dir (`e2e/fixtures/fonts/`, licence beside it: a licence text under `src/` counts as
uncovered patch lines). No schema, no UI, no finish check row (P38b). D8 override: no interface size. D9:
the built-in faces stay as they are. Re-tagged `[lite]`: no spec delta, one source file.

- [x] G1 `pdfFonts.ts` (`loadOwnPdfFont`, beside `loadPdfFonts`) embeds a static `.ttf` (the kit's sample
      `Lato-Regular.ttf`) and an OFL `.otf` passed as bytes by the caller: the PDF parses and holds the embedded
      font; the title box is within 0.5 mm of the one the font's own metrics give.
- [x] G2 the read path beside the book (the book folder, through the store's file access in a test double)
      gives the bytes G1 embeds.
- [x] G3 "the file is not there" vs "the file cannot be read": a test pins whichever answer is true.
- [x] G4 a book with no own font: the PDF bytes equal main's (existing pdf tests unedited and green).
- **Browser check:** none (core print only; no UI). The unit tests parse the produced PDF.

## Done when

- G1–G4 as unit tests; `## Gate result` states PASS/FAIL per question with the measured numbers.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green.

## Gate result

**GATE: PASS.** (3): the two reasons can be told apart (`gone` / `unread`). Tests:
`src/core/pdf/pdfFonts.own.test.ts`. Measured 2026-12-14 with `@cantoo/pdf-lib` 2.11.1 and `@pdf-lib/fontkit`
1.1.1 in vitest (happy-dom).

1. **Embedding: PASS.** `loadPdfFonts` cannot take a person's file as it stands: every face it opens is a
   built-in variable WOFF2 (it sets `wght` from `fvar`, which a static font has not; it rebuilds each glyph as
   TrueType quadratics, which drops CFF's cubic curves). The gate adds `loadOwnPdfFont(lib, doc, bytes)` beside it
   (the caller reads the file; fontkit's own subset, wrapped for pdf-lib's `encode()`; `cff` kept so CFF outlines go
   to `FontFile3`). Title `Lisbon, Wave & Tide` at 12 mm, the PDF saved and parsed again:
   - `Lato-Regular.ttf` (kit sample, 657 212 B): `CIDFontType2` + `FontFile2`, subset 7 434 B; every glyph's
     outline (SVG path) and advance equal the file's; the PDF's title box (from `W` widths and `TJ` kerning
     shifts, `FontDescriptor` Ascent/Descent) minus the box by the file's own metrics (fontkit layout with
     kerning, `hhea`) = **0.000 mm** on every side (tolerance 0.5 mm; the test pins 1e-6).
   - `SourceSans3-Regular.otf` (OFL fixture, CFF, 334 924 B): `CIDFontType0` + `FontFile3` (`CIDFontType0C`),
     subset 6 267 B; every glyph's charstring equals the file's byte for byte; box Δ **0.000 mm** on every side.
   - The title's text reads back through `ToUnicode`; kerning pairs are written as `TJ` shifts.
   - Not checked: the browser's own shaping (HarfBuzz) of the same file; the screen side is the font's own
     metrics with fontkit's kerning, which the brief allows. Variable `.ttf`, `.ttc`, WOFF/WOFF2: not in the gate.
2. **Beside the book: PASS, with one method to add in P38b.** The bytes are read from `books/<id>/<file>` by the
   File System Access calls the store makes (`getDirectoryHandle('books')` → `(<id>)` → `getFileHandle` →
   `getFile()`), a browser-shaped double in the test; `arrayBuffer()` gives the file's exact bytes and they embed.
   The store's own protocol cannot read them yet: `LibraryFileHandle` has only `getText` (`File.text()`), and a
   font through UTF-8 decoding is a different file (pinned: other length, other bytes). P38b adds a bytes read
   (`getBytes` → `getFile().arrayBuffer()` in `src/project/fsa/handles.ts`) and the write of the file beside
   `book.json`. The core test cannot import `src/project` (`core-is-pure`), so it repeats those calls.
3. **Missing vs unreadable: they differ.** Not there: `getFileHandle` rejects `NotFoundError` (the store already
   tells it apart, `layout.ts` `isNotFoundError`) → `gone`. Cannot be read: the read rejects another error
   (`NotReadableError` pinned; `NotAllowedError` alike), or the bytes are no font (not a font, empty, cut short
   at 2 KB: `loadOwnPdfFont` rejects) → `unread`. So rd-cover-1 4.9.5 keeps its two sentences (`gone`,
   `unread`); `…could not be read.` is only the `unread` one.

G4: no own font means no call of `loadOwnPdfFont`; `loadPdfFonts` changed only by moving the page font-name map
into a shared helper. The existing pdf tests (25 files, 227 tests, with the cover byte pins) pass unedited.
