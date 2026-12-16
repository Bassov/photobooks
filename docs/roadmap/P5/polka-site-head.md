# polka-site-head

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-head
Status: done

## Scope

P47b of `rd-prod-w8` (§6 P47b: `<head>` rows, Musts H2–H4) as rewritten by `rd-prod-w8-1` §4 (`<body>`, SH19,
a book's own address, the sheet; Musts H1, H5–H9) and §5 (tests that pin the old look); w8-1 wins where they
differ. After P49a (#1201), KH5–KH7 (#1225, #1232, #1243), P47a (#1262). UI ref: kit `personal-site` scenarios
`19-noscript`, SH22–SH29 (`uikit/src/shelf/site/page.ts` `noScriptMarkup`, `noscript.css`). D8, D9, D10.10.
Files: `src/shelf/slots/head.ts`, `src/site/renderSitePage.tsx` (a string writer, no React), `src/shelf/site.css`
(the one rule of w8-1 2.1), unit tests beside (+ snapshot), new `e2e/polka-site-noscript.spec.ts`. Off limits:
`uikit/**` (read only), `src/shelf/slots/{reader,address}.ts`, `src/shelf/reader/**`, `src/shelf/model/**`,
`shelf.html`, `site.html`, `vite.config.ts`, `src/polka/**`, `src/editor/**`, `src/core/**`, `src/render/**`,
check/dep/knip config, old site specs and `siteSystem.css` (only `static-export` lines that pin the old list).

- [x] `<head>`: today's, unchanged (title, description, canonical, `og:`, share image, icon) + preload of the chrome
      face's latin file and Inter's.
- [x] `<body>`: the site's root with `pageMarkup(owner, { makeHref })`, then `<noscript><div class="pk-site is-doc">` + `noScriptMarkup(owner, …)` on every page, then the data and the viewer's script.
- [x] SH19: the catalog in its order through `bookOf(entry)` with `href: pageHref(entry.href)`; empty → `NO_BOOKS`.
- [x] A book's own address: `book` = `bookOf(input.entry)`, `shelfHref` through today's back-link guard.
- [x] The sheet via `assets.css` (nothing inlined); `ul.ss-noscript` / `site-noscript` no longer written.
- [x] While a book is open `document.title` is that book page's title; back on the shelf, the home's.
- **Browser check:** the written site with scripts off at 1440 × 900 and 390 × 844 beside the kit's `No script`
  and `No script, phone`: header, line, list, footer.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green.
- H1, H5–H7, H9 in `e2e/polka-site-noscript.spec.ts` (`javaScriptEnabled: false`); H2, H8 in
  `src/site/renderSitePage.test.tsx`; H3 `static-export`'s head assertions pass; H4 header/footer rects stand.
