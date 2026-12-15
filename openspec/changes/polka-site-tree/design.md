## Decisions

1. `SiteBookFacts.design?: CoverDesign` (core names; `coverOf` maps them to kit letters), written in `catalogEntry` from `designOf(book)`. The book stores no tone field; `spine.cloth` and `ink` (what `coverOf` reads) exist already.
2. `SiteMeta.madeWith?: string`, resolved once: `input.site.madeWith`, else `globalThis.location?.origin`; parsed with `URL` and normalized to its `origin`; dropped when unparsable, not a string, not `http(s)`, or the host is `localhost` / `*.localhost` / `127.0.0.1` / `[::1]`. It rides in `site`, so page data and `book.json` carry it.
3. Icons travel as viewer bundle files (the loader is not edited): the plugin lists `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`; `buildSiteTree` writes them at the root and adds `SitePageAssets.icons` (page-relative `{ rel, href, type?, sizes? }`, `index.html`'s three lines) when present.
4. Chrome face: the plugin emits the two Schibsted Grotesk files of `uikit/public/fonts/` as `fonts/<name>` assets in `files`; `SITE_SYSTEM_FACE` leaves `files` and `preload`.

## Touch-set & Test Plan

| Path                                         | Why                    |
| -------------------------------------------- | ---------------------- |
| `src/site/siteInput.ts`                      | new fields             |
| `src/site/export/buildSiteTree.ts`           | writes them            |
| `src/site/export/buildSiteTree.test.ts`      | O1–O3                  |
| `scripts/vite-site-viewer-manifest.mjs`      | fonts, icons           |
| `scripts/vite-site-viewer-manifest.test.mjs` | O3                     |
| `e2e/static-export-viewer.spec.ts`           | font count pin 12 → 14 |

Spec delta: `site-export` (three MODIFIED requirements).

- Tests: O1 design; O2 madeWith given / stubbed `location` / `localhost` / malformed; O3 each font and icon once, root icons, links, no opsz, no webmanifest; PBT unedited (O4). No e2e.
