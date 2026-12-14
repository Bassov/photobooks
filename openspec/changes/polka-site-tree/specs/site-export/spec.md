## MODIFIED Requirements

### Requirement: Viewer bundle in every export

The production build SHALL emit `site-viewer.json` listing the site viewer entry's files (entry chunk, static imports, CSS, assets, and the dynamic-import closure the pages load lazily — the home's GL books and three — copied but not linked; the sample shell and perf hooks left out) plus the UI fonts (`fonts/fonts.css` first among the CSS, its font files, the chrome face's `schibsted-grotesk-latin-wght-normal.woff2` and `-latin-ext-` files, and the `-latin-wght-normal` faces of `fonts.css` to preload; the Site Inter Display face is not listed) and the tab's icons `favicon.ico`, `favicon.svg`, `apple-touch-icon.png` (no `site.webmanifest`, no `icon-192/512`). JS-hosted URLs (lazy imports and their preload dependencies) SHALL resolve relative to the importing chunk. Every Export SHALL load those files into the worker request's `viewer`, with root-absolute CSS `url(/…)` rewritten relative to `viewer/` and their files included; the tree SHALL hold the icons at the site root and every other viewer file under `viewer/`, and every exported page links the viewer CSS, the fonts stylesheet and JS, preloads the Latin font faces and gets the icons' three `<link>` lines (`icon` 48x48 `.ico`, `icon` `image/svg+xml`, `apple-touch-icon`) as page-relative URLs; a missing manifest or file SHALL fail the export with `unknown`.

#### Scenario: Served export

- **WHEN** an exported `dist/` is served by a plain static server and a book page is opened
- **THEN** the viewer CSS applies, the next page turns, and no asset request 404s

#### Scenario: Served export fonts

- **WHEN** the home and a book page of a served export are opened
- **THEN** the font files exist under `viewer/fonts/`, `document.fonts` reports "Inter Variable" and "Lora Variable" loaded and "Site Inter Display" checks for Cyrillic text, and no request (the home's lazy GL chunks included) fails

### Requirement: Site book data

Every catalog book SHALL carry the site book data of its published revision: `trimMm`, the UTC `year` of `publishedAtMs`, `pageCount` = 2(n − 1), `spine {cloth: cover back fill, text: spine text else the title, ink}` with ink `#F1F3F6` when the cloth's relative luminance is below 0.23 and `#2E2C2D` otherwise, `paper` = the book's page colour else `#FBFAF7`, `endpaper` `#E9E4DA`, and the cover `design` (`designOf` the book; absent in sites written before it). Each book SHALL also get `books/<key>/book.json`: the book-page input with its catalog entry, key-sorted, next to its `index.html`.

#### Scenario: Book data file

- **WHEN** a library with two published books is exported
- **THEN** each book directory holds `book.json` whose `entry` has that book's year, page count, spine and design

### Requirement: Site settings in export and publish

Export site and Publish SHALL build every page from the library's `site` settings (title, else "Polka"; author; intro). Publish SHALL add the canonical `url` from Hosting's `publicBaseUrl` without a trailing slash; Export to a folder has no url. Every page's `site` SHALL carry `madeWith`, the origin of the app that wrote it: the input's, else the worker's `location.origin`, absent when that is not an `http(s)` origin or its host is `localhost`. Without site settings the output SHALL equal the title-only default (with that `madeWith`).

#### Scenario: Exported home uses the site settings

- **WHEN** a library with `site: { title: 'Alps & Sea', author: 'Ann' }` is exported
- **THEN** the home `<title>` names "Alps & Sea" and its lead reads "Books by Ann."
