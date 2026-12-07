# rd-fonts-dagger-overlap

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-fonts-dagger-overlap
Status: done

## Scope

The book font registry (`src/fonts/bookFonts.ts`) copies fontsource's latin and latin-ext unicode ranges, which both claim U+2020 (†), U+0131 (ı) and U+0152–0153 (Œ œ). The property test in `src/fonts/bookFonts.test.ts` fails whenever fast-check samples U+2020 (seed 1957091290, PR #891 run 47752328565), so main goes red at random.

- [x] Each overlapping code point goes to the one subset whose file has the glyph (cmap check of the woff2 files): † → latin-ext, ı Œ œ → latin; `public/fonts/fonts.css` mirrors the registry.
- [x] A deterministic unit test walks every range of every family/style in `BOOK_FONT_FACES` and finds no overlap besides the combining marks U+0304, U+0308, U+0329; the property test stays.
- [x] Example test: U+2020 in Lora Variable normal and italic → exactly one face.
- [x] The property test passes with seed 1957091290.
- **Browser check:** none (registry ranges only; the PDF picks the face that has the glyph).
