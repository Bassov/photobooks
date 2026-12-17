# pdf-pages

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item pdf-pages
Status: done

Why: Owner-found 2026-12-12: the Thailand demo-book PDF had pages 2–3 empty and frames off-grid; the worker had no rasteriser (pdftoppm / mutool / magick not found) and looked only at the cover PNG. `paintPdf.test.ts` checks structure on a fixture, not paint per page (process item P-20261217-0348-2).

## Scope

- [ ] `scripts/pdf-pages.mjs` + `pnpm pdf:pages <file.pdf> [--pages 1-4] [--out dir] [--scale 0.5]`: renders pages with `pdfjs-dist` (devDependency, pinned exact) inside the existing Playwright Chromium (no native deps); writes PNGs a worker can Read.
- [ ] One line in `docs/agent-loop.md`: an item whose output is a file the Owner opens (PDF, image) renders ≥3 pages with `pdf:pages` and Reads them before exit.
- [ ] One test on the product PDF export path with the sample book that has photos: for each page, every frame rect (from the model, ±1 mm) has non-background paint over ≥90 % of its box; no page with frames is blank.
- [ ] `paintPdf.test.ts` stays as is.
- **Browser check:** none (tooling + test; no UI).

## Done when

- The new test fails on the #1063 head before its RESUME 2 (blank pages 2–3) and passes on main.
- `pnpm pdf:pages` renders 4 pages of the sample book in <30 s locally.
- CI time added <60 s.
- PR body: new devDependency, licence, size; Security Review note.

## Hard nos

- Off limits: `src/polka/**`, `uikit/**`, `scripts/unit-changed.mjs`, `quality/gates.json`, `src/site/**`, `e2e/site-*.spec.ts`, `playwright.config.ts`.
