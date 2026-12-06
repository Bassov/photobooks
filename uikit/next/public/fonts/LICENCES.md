# Typefaces of the Polka design, self-hosted

Copied on 2026-12-05 from the `@fontsource-variable` packages (version 5.3.0) installed for the reel
(`reel/node_modules/@fontsource-variable/`), by `shared/design/rd-foundation/tools/copy-fonts.mjs`.
Nothing was fetched from the network and the files were not modified. `fonts.css` holds the
`@font-face` rules; the family names are the ones `core/tokens.css` asks for.

| Family | Files | Size | Scripts | Licence | Copyright |
|---|---|---|---|---|---|
| Schibsted Grotesk (variable, 400–900, roman) | `schibsted-grotesk-latin-wght-normal.woff2`, `schibsted-grotesk-latin-ext-wght-normal.woff2` | 46,752 + 20,924 bytes | Latin, Latin Extended. No Cyrillic | SIL OFL 1.1, `OFL-SchibstedGrotesk.txt` | 2023 The Schibsted-Grotesk Project Authors (github.com/schibsted/schibsted-grotesk) |
| Newsreader (variable, 200–800, optical size 6–72, roman and italic) | `newsreader-latin-opsz-normal.woff2`, `newsreader-latin-ext-opsz-normal.woff2`, `newsreader-latin-opsz-italic.woff2`, `newsreader-latin-ext-opsz-italic.woff2` | 132,000 + 86,608 + 146,872 + 95,540 bytes | Latin, Latin Extended. No Cyrillic | SIL OFL 1.1, `OFL-Newsreader.txt` | 2020 The Newsreader Project Authors (github.com/productiontype/Newsreader) |
| Geist Mono (variable, 100–900, roman) | `geist-mono-latin-wght-normal.woff2`, `geist-mono-latin-ext-wght-normal.woff2`, `geist-mono-cyrillic-wght-normal.woff2` | 23,128 + 14,696 + 12,940 bytes | Latin, Latin Extended, Cyrillic | SIL OFL 1.1, `OFL-GeistMono.txt` | 2024 The Geist Project Authors (github.com/vercel/geist-font) |
| Lato (Regular, 400, roman; the sample of an added font) | `sample/Lato-Regular.ttf` | 657,212 bytes | Not checked | SIL OFL 1.1, `sample/OFL-Lato.txt` | 2010–2015 Łukasz Dziedzic (latofonts.com) |

Lato was copied on 2026-12-06 from the Studio's `studio/photobooks/editor/full/sample/` (itself from the
`fonts-lato` package), whole and unmodified, with its licence file. It is not in `fonts.css`: only the
scenarios that show a font added to a book fetch it.

The OFL allows bundling and serving the fonts with a product; the licence text and the copyright
line must travel with the files, and the fonts may not be sold by themselves.

Used by the mock-ups 15 to 23 in `editor/full/`. The 17 accepted mock-ups, the demos and the reel
still load the same families as before (Google Fonts, or the reel's own copies): they were not
touched. `identity/fonts/SchibstedGrotesk-wght.ttf` remains the source of the logo's outlines.

Not checked: whether these files render pixel for pixel like the Google-served ones.
