# pdf-pages

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item pdf-pages
Status: done

Why: Owner-found 2026-12-12: the Thailand demo-book PDF had pages 2–3 empty and frames off-grid; the worker had no rasteriser (pdftoppm / mutool / magick not found) and looked only at the cover PNG. `paintPdf.test.ts` checks structure on a fixture, not paint per page (process item P-20261217-0348-2).

## Scope

- [x] `scripts/pdf-pages.mjs` + `pnpm pdf:pages <file.pdf> [--pages 1-4] [--out dir] [--scale 0.5]`: renders pages with `pdfjs-dist` (devDependency, pinned exact) inside the existing Playwright Chromium (no native deps); writes PNGs a worker can Read.
- [x] One line in `docs/agent-loop.md`: an item whose output is a file the Owner opens (PDF, image) renders ≥3 pages with `pdf:pages` and Reads them before exit.
- [x] One test on the product PDF export path with the sample book that has photos: for each page, every frame rect (from the model, ±1 mm) has non-background paint over ≥90 % of its box; no page with frames is blank.
- [x] `paintPdf.test.ts` stays as is.
- **Browser check:** none (tooling + test; no UI).

## Done when

- The new test fails on the #1063 head before its RESUME 2 (blank pages 2–3) and passes on main.
- `pnpm pdf:pages` renders 4 pages of the sample book in <30 s locally.
- CI time added <60 s.
- PR body: new devDependency, licence, size; Security Review note.

## Hard nos

- Off limits: `src/polka/**`, `uikit/**`, `scripts/unit-changed.mjs`, `quality/gates.json`, `src/site/**`, `e2e/site-*.spec.ts`, `playwright.config.ts`.

## Done

`pnpm pdf:pages` (pdfjs-dist 6.5.438 in Playwright Chromium) renders 4 pages of the sample book in 0.9 s, all 112 in 10.4 s. `e2e/sample-book-pdf-paint.spec.ts` (5 s) passes on main and also on the #1063 head before RESUME 2 (`5dff8169`): that head prints the same book, and its blank pages 2–3 are the title spread (no photo frames), so the paint check cannot fail there. With the painter made to skip two spreads it fails, naming the blank pages and unpainted frames.
