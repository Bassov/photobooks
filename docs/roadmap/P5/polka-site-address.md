# polka-site-address

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-address
Status: done

## Scope

P48b of `rd-prod-w8` (spec §7 P48b: the Kit → Product table and Musts A1–A7; §7 P48a for context; §10 lanes).
After P48a polka-site-reader (#1274) and P47b polka-site-head (#1276). UI ref: kit page `site-lightbox`
(`/uikit/#/full/site-lightbox?scenario=<name>&still=1`). D8 (no interface size), D9 (never raise missing Cyrillic),
D10.10. Files: `src/shelf/slots/address.ts` (the stand-in that writes nothing replaced), new
`src/shelf/reader/address.ts` (+ unit test beside); e2e cases in `e2e/polka-site-reader.spec.ts`; a one-line wiring
change in `src/shelf/slots/reader.ts` only if the address slot cannot be reached otherwise (named in the PR body).
Off limits: `uikit/**` (read only; a kit gap goes in the PR body), `src/site/**`, `src/shelf/slots/head.ts`,
`src/shelf/site.css`, `site.html`, `shelf.html`, `vite.config.ts`, `src/polka/**`, `src/editor/**`, `src/core/**`,
`src/render/**`, `package.json`, `eslint.config.js`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`,
`knip.json`, old site specs.

- [x] The address, today's rule unchanged: a book opens → `pushState` to its page (`pageHref`); a turn →
      `replaceState` with `hashForSlide`; `Shelf` or Esc → back to the home's address; `popstate` opens or closes
      through `Reading.open` / `close`. A book only taken in hand writes nothing.
- [x] A book's page opened directly: the shelf with that book in hand and the reader open at the hash's view
      (`slideForHash`); an unknown hash → the title.
- [x] RD09 `Copy link` copies `location.href` (the book's page and the view); `Link copied` for 2000 ms.
- [x] RD03/RD04 full screen is the whole page (`root: document.documentElement`); the bar's rest rule is the kit's.
- [x] Esc: in full screen the browser takes the first (full screen ends), then zoom, then the book.
- [x] RD10 `document.fullscreenEnabled` false: the full-screen command is absent.
- [x] No system Share (tracker D36): `Copy link` is the one way.
- **Browser check:** `/shelf.html?books=8` at 1440 × 900: open the book in hand, → twice, reload → the same book at
  the same view; Back closes, Forward opens; `Copy link` shows `Link copied`; full screen covers the page.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; unit tests for `src/shelf/reader/address.ts`.
- A1 open, turn twice, reload: the same book at the same view; A2 Back closes the book, Forward opens it; A3
  `Copy link` puts `location.href` on the clipboard, the toast's rect and words equal RD09; A4
  `document.fullscreenElement === document.documentElement` after the command; A5 Esc three times from zoomed full
  screen: full screen, zoom, book, in that order; A6 with `fullscreenEnabled` false RD10's bar; A7 no
  `navigator.share` call in `src/shelf/` — all in `e2e/polka-site-reader.spec.ts`.
- The PR body lists each table row and each Must with how it is met (or why not built here).
