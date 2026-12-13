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
| Lora (variable file, held at 400 by `fonts.css`, roman; Title font list) | `lora-latin-wght-normal.woff2` | 37,788 bytes | Latin | SIL OFL 1.1, `OFL-Lora.txt` | 2011 The Lora Project Authors (github.com/cyrealtype/Lora-Cyrillic) |
| Fraunces (variable file, held at 400 by `fonts.css`, roman; Title font list) | `fraunces-latin-wght-normal.woff2` | 36,620 bytes | Latin | SIL OFL 1.1, `OFL-Fraunces.txt` | 2020 The Fraunces Project Authors (github.com/undercasetype/Fraunces) |
| Inter (variable file, held at 400 by `fonts.css`, roman; Title font list) | `inter-latin-wght-normal.woff2` | 48,256 bytes | Latin | SIL OFL 1.1, `OFL-Inter.txt` | 2016 The Inter Project Authors (github.com/rsms/inter) |
| Lato (Regular, 400, roman; the sample of an added font) | `sample/Lato-Regular.ttf` | 657,212 bytes | Not checked | SIL OFL 1.1, `sample/OFL-Lato.txt` | 2010–2015 Łukasz Dziedzic (latofonts.com) |

Lato was copied on 2026-12-06 from the Studio's `studio/photobooks/editor/full/sample/` (itself from the
`fonts-lato` package), whole and unmodified, with its licence file. It is not in `fonts.css`: only the
scenarios that show a font added to a book fetch it.

Lora and Inter were copied on 2026-12-08 (rd-cover round 65) from the repository's own `public/fonts/`
(`@fontsource-variable` 5.3.0, added in #150), whole and unmodified, with their licence files
(`LICENSE-Lora-OFL.txt`, `LICENSE-Inter-OFL.txt`, renamed). `fonts.css` declares them at weight 400 only: the
mock-ups `11`, `11e`–`11h` load the 400 instance and set the list's 500 rows in it.

Fraunces was downloaded once on 2026-12-08 (rd-cover round 65, with the Owner's permission Q-39) from
jsdelivr's `@fontsource-variable/fraunces` (`files/fraunces-latin-wght-normal.woff2` and `LICENSE`, saved as
`OFL-Fraunces.txt`), whole and unmodified. The repository has no other copy. `fonts.css` holds it at 400 like
Lora and Inter.

The OFL allows bundling and serving the fonts with a product; the licence text and the copyright
line must travel with the files, and the fonts may not be sold by themselves.

Used by the mock-ups 15 to 23 in `editor/full/`. The 17 accepted mock-ups, the demos and the reel
still load the same families as before (Google Fonts, or the reel's own copies): they were not
touched. `identity/fonts/SchibstedGrotesk-wght.ttf` remains the source of the logo's outlines.

Not checked: whether these files render pixel for pixel like the Google-served ones.
