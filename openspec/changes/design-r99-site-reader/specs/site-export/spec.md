## MODIFIED Requirements

### Requirement: Viewer bundle in every export

The production build SHALL emit `site-viewer.json` listing the site viewer entry's files (entry chunk, static imports, CSS, assets, and the dynamic-import closure the pages load lazily — the home's GL books and three — copied but not linked; the sample shell and perf hooks left out) plus the UI fonts (`fonts/fonts.css` first among the CSS, its font files, the kit's chrome faces — `schibsted-grotesk-latin-wght-normal.woff2` and `-latin-ext-`, the reader title's Newsreader `newsreader-latin{,-ext}-opsz-{normal,italic}.woff2` and `OFL-Newsreader.txt` — and the `-latin-wght-normal` faces of `fonts.css` to preload; the Site Inter Display face is not listed) and the tab's icons of `public/`, emitted as `icons/favicon-48.ico`, `icons/favicon.svg`, `icons/apple-touch-icon.png` (no bundle URL ends in `/favicon.ico`; no `site.webmanifest`, no `icon-192/512`). JS-hosted URLs (lazy imports and their preload dependencies) SHALL resolve relative to the importing chunk. Every Export SHALL load those files into the worker request's `viewer`, with root-absolute CSS `url(/…)` rewritten relative to `viewer/` and their files included; the tree SHALL hold the icons at the site root as `favicon.ico`, `favicon.svg`, `apple-touch-icon.png` and every other viewer file under `viewer/`, and every exported page links the viewer CSS, the fonts stylesheet and JS, preloads the Latin font faces and gets the icons' three `<link>` lines (`icon` 48x48 `.ico`, `icon` `image/svg+xml`, `apple-touch-icon`) as page-relative URLs; a missing manifest or file SHALL fail the export with `unknown`.

#### Scenario: Served export

- **WHEN** an exported `dist/` is served by a plain static server and a book page is opened
- **THEN** the viewer CSS applies, the next page turns, and no asset request 404s

#### Scenario: Served export fonts

- **WHEN** the home and a book page of a served export are opened
- **THEN** the font files exist under `viewer/fonts/`, `document.fonts` reports "Inter Variable" and "Lora Variable" loaded and "Site Inter Display" checks for Cyrillic text, and no request (the home's lazy GL chunks included) fails

#### Scenario: An exported site

- **WHEN** a site exported from the editor is served and its home opened
- **THEN** the shelf shows its books; Enter opens the book in hand, → turns and `+` zooms, with no failed request
